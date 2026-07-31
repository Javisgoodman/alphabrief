/**
 * 네이버 금융 스크래퍼
 * Vercel 서버사이드에서 실행 — 네이버 금융 HTML/JSON 파싱
 */

const NAV_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8',
  'Accept-Encoding': 'gzip, deflate, br',
  'Referer': 'https://finance.naver.com/',
  'Connection': 'keep-alive',
};

const JSON_HEADERS = {
  ...NAV_HEADERS,
  'Accept': 'application/json, text/plain, */*',
};

async function navFetch(url: string, json = false): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: json ? JSON_HEADERS : NAV_HEADERS,
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

// ── 한국어 종목명 → 종목코드 매핑 ──
const KR_MAP: Record<string, string> = {
  '삼성전자': '005930', '삼성': '005930',
  'sk하이닉스': '000660', 'sk하이': '000660', '하이닉스': '000660',
  '현대차': '005380', '현대자동차': '005380', '현대': '005380',
  '카카오': '035720',
  '네이버': '035420', 'naver': '035420',
  '기아': '000270', '기아차': '000270',
  '포스코': '005490', 'posco': '005490',
  'kb금융': '105560',
  '신한지주': '055550',
  'lg전자': '066570',
  'lg에너지솔루션': '373220',
  '삼성바이오로직스': '207940',
  '현대모비스': '012330',
  '셀트리온': '068270',
  '크래프톤': '259960',
  '카카오뱅크': '323410',
  '엔씨소프트': '036570',
  'sk텔레콤': '017670', 'skt': '017670',
  'kt': '030200',
  'lg화학': '051910',
  '한국전력': '015760',
  '두산에너빌리티': '034020',
  '삼성물산': '028260',
  '현대글로비스': '086280',
};

// 미국 주식 티커 목록
const US_TICKERS = new Set([
  'AAPL','NVDA','TSLA','MSFT','AMZN','GOOGL','GOOG','META','NFLX',
  'AMD','INTC','QCOM','AVGO','TSM','ASML','ARM',
  'JPM','BAC','GS','BRK.B','V','MA',
  'JNJ','PFE','MRK','ABBV',
  'XOM','CVX',
  'SPY','QQQ','DIA','IWM',
]);

export function resolveTicker(input: string): { code: string; isKR: boolean } {
  const lower = input.toLowerCase().trim();

  // 1) 한국어 이름
  if (KR_MAP[lower]) return { code: KR_MAP[lower], isKR: true };

  // 2) 6자리 숫자 → KRX
  if (/^\d{6}$/.test(input)) return { code: input, isKR: true };

  // 3) 미국 티커
  const upper = input.toUpperCase();
  if (US_TICKERS.has(upper) || /^[A-Z]{1,5}(\.[A-Z])?$/.test(upper)) {
    return { code: upper, isKR: false };
  }

  // 4) 기본: KRX 가정
  return { code: input, isKR: true };
}

// ── 네이버 금융: 한국 주식 현재가 + 기본 정보 ──
export async function getKRStock(code: string) {
  // 모바일 API (JSON)
  const mobileUrl = `https://m.stock.naver.com/api/stock/${code}/basic`;
  const mobileJson = await navFetch(mobileUrl, true);

  let price = 0, change = 0, changePct = 0, name = '', marketCap = '', per = 0, pbr = 0;

  if (mobileJson) {
    try {
      const d = JSON.parse(mobileJson);
      price     = parseFloat(d.closePrice?.replace(/,/g,'') ?? '0');
      change    = parseFloat(d.compareToPreviousClosePrice?.replace(/,/g,'') ?? '0');
      changePct = parseFloat(d.fluctuationsRatio ?? '0');
      name      = d.stockName ?? '';
      per       = parseFloat(d.per ?? '0');
      pbr       = parseFloat(d.pbr ?? '0');
      marketCap = d.marketValue ? formatMarketCap(parseFloat(d.marketValue.replace(/,/g,'')) * 1e8, 'KRW') : '-';
    } catch { /* fallthrough */ }
  }

  // 폴백: PC 버전 HTML 파싱
  if (!price) {
    const html = await navFetch(`https://finance.naver.com/item/main.nhn?code=${code}`);
    if (html) {
      const priceMatch = html.match(/id="_nowVal"[^>]*>([\d,]+)</);
      const changeMatch = html.match(/id="_diff"[^>]*>([\d,.]+)</);
      const nameMatch = html.match(/class="wrap_company"[^>]*>[\s\S]*?<h2[^>]*><a[^>]*>([^<]+)</);
      if (priceMatch) price = parseFloat(priceMatch[1].replace(/,/g,''));
      if (changeMatch) change = parseFloat(changeMatch[1].replace(/,/g,''));
      if (nameMatch) name = nameMatch[1].trim();
      if (price && change) changePct = +((change / (price - change)) * 100).toFixed(2);
    }
  }

  return { price, change, changePct, name, marketCap, per, pbr, currency: 'KRW', isKR: true };
}

// ── 네이버 금융: 분기 실적 ──
export async function getKRQuarterly(code: string) {
  const html = await navFetch(`https://finance.naver.com/item/coinfo.naver?code=${code}&target=finsum_more`);
  if (!html) return [];

  const results: any[] = [];

  // 분기 실적 테이블 파싱
  // 매출액, 영업이익, 당기순이익 행 추출
  const tableMatch = html.match(/분기[\s\S]*?<\/table>/);
  if (!tableMatch) return [];

  const rows = tableMatch[0].match(/<tr[\s\S]*?<\/tr>/g) ?? [];
  const quarters: string[] = [];
  const revenues: number[] = [];
  const opProfits: number[] = [];
  const netIncomes: number[] = [];

  rows.forEach(row => {
    const cells = row.match(/<th[^>]*>([\s\S]*?)<\/th>|<td[^>]*>([\s\S]*?)<\/td>/g) ?? [];
    const texts = cells.map(c => c.replace(/<[^>]+>/g,'').trim().replace(/&nbsp;/g,'').replace(/,/g,''));
    if (!texts.length) return;

    const label = texts[0];
    if (label.includes('분기') || /\d{4}\/\d{2}/.test(label)) {
      // 헤더 행: 분기 레이블
      texts.slice(1).forEach(t => { if (t) quarters.push(t); });
    } else if (label.includes('매출액')) {
      texts.slice(1).forEach(t => revenues.push(parseFloat(t) || 0));
    } else if (label.includes('영업이익')) {
      texts.slice(1).forEach(t => opProfits.push(parseFloat(t) || 0));
    } else if (label.includes('당기순이익') || label.includes('순이익')) {
      texts.slice(1).forEach(t => netIncomes.push(parseFloat(t) || 0));
    }
  });

  for (let i = 0; i < Math.min(quarters.length, 8); i++) {
    const raw = quarters[i]; // e.g. "2024/12" or "2024.12"
    const match = raw.match(/(\d{4})[./](\d{2})/);
    let quarter = raw;
    if (match) {
      const m = parseInt(match[2]);
      quarter = `${match[1]}Q${Math.ceil(m/3)}`;
    }
    results.push({
      quarter,
      revenue:         (revenues[i]   ?? 0) * 1e8,  // 억원 → 원
      operatingProfit: (opProfits[i]  ?? 0) * 1e8,
      netIncome:       (netIncomes[i] ?? 0) * 1e8,
      eps:             0,
      revenueGrowth:   undefined,
    });
  }
  return results;
}

// ── 네이버 금융: 뉴스 ──
export async function getKRNews(code: string) {
  const html = await navFetch(`https://finance.naver.com/item/news_news.naver?code=${code}&page=1`);
  if (!html) return [];

  const items: any[] = [];
  const rows = html.match(/<tr class="[^"]*"[\s\S]*?<\/tr>/g) ?? [];

  rows.slice(0, 8).forEach(row => {
    const titleMatch = row.match(/title="([^"]+)"/);
    const dateMatch  = row.match(/(\d{4}\.\d{2}\.\d{2})/);
    if (titleMatch && dateMatch) {
      const title = titleMatch[1].trim();
      items.push({
        date: dateMatch[1].replace(/\./g, '-'),
        title,
        sentiment: sentimentOf(title),
      });
    }
  });
  return items.slice(0, 5);
}

// ── 네이버 금융: 환율 ──
export async function getNaverFX() {
  const url = 'https://finance.naver.com/marketindex/';
  const html = await navFetch(url);
  if (!html) return null;

  const rates: Record<string, number> = {};

  // 환율 파싱: USD, EUR, JPY(100엔), CNY
  const patterns: Array<[string, string]> = [
    ['USD', 'USD'],
    ['EUR', 'EUR'],
    ['JPY', 'JPY'],
    ['CNY', 'CNY'],
  ];

  // 네이버 마켓인덱스 환율 JSON API 시도
  const fxJson = await navFetch('https://finance.naver.com/marketindex/exchangeList.naver', true);
  if (fxJson) {
    try {
      const arr = JSON.parse(fxJson);
      if (Array.isArray(arr)) {
        arr.forEach((item: any) => {
          const sym: string = item.isoAlpha ?? '';
          const rate = parseFloat(item.value ?? '0');
          if (sym === 'USD' && rate > 0) rates['USD_KRW'] = rate;
          if (sym === 'EUR' && rate > 0) rates['EUR_KRW'] = rate;
          if (sym === 'JPY' && rate > 0) rates['JPY_KRW'] = +(rate / 100).toFixed(4); // 100엔 → 1엔
          if (sym === 'CNY' && rate > 0) rates['CNY_KRW'] = rate;
        });
      }
    } catch { /* fallback */ }
  }

  // HTML 파싱 폴백
  if (!rates['USD_KRW'] && html) {
    const usdMatch = html.match(/USD[\s\S]{0,200}?<span class="value">([\d,]+\.?\d*)<\/span>/);
    const eurMatch = html.match(/EUR[\s\S]{0,200}?<span class="value">([\d,]+\.?\d*)<\/span>/);
    const jpyMatch = html.match(/JPY[\s\S]{0,200}?<span class="value">([\d,]+\.?\d*)<\/span>/);
    const cnyMatch = html.match(/CNY[\s\S]{0,200}?<span class="value">([\d,]+\.?\d*)<\/span>/);
    if (usdMatch) rates['USD_KRW'] = parseFloat(usdMatch[1].replace(/,/g,''));
    if (eurMatch) rates['EUR_KRW'] = parseFloat(eurMatch[1].replace(/,/g,''));
    if (jpyMatch) rates['JPY_KRW'] = +(parseFloat(jpyMatch[1].replace(/,/g,'')) / 100).toFixed(4);
    if (cnyMatch) rates['CNY_KRW'] = parseFloat(cnyMatch[1].replace(/,/g,''));
  }

  return Object.keys(rates).length > 0 ? rates : null;
}

// ── 미국 주식: Yahoo Finance (Vercel에서 동작) ──
export async function getUSStock(ticker: string) {
  const YF_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'application/json',
    'Referer': 'https://finance.yahoo.com/',
  };

  try {
    const [chartRes, summaryRes] = await Promise.all([
      fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?interval=1d&range=1d`, { headers: YF_HEADERS, cache: 'no-store' }),
      fetch(`https://query1.finance.yahoo.com/v10/finance/quoteSummary/${ticker}?modules=summaryDetail,defaultKeyStatistics,assetProfile,price`, { headers: YF_HEADERS, cache: 'no-store' }),
    ]);

    const chart   = chartRes.ok   ? await chartRes.json()   : null;
    const summary = summaryRes.ok ? await summaryRes.json() : null;

    const meta = chart?.chart?.result?.[0]?.meta;
    if (!meta?.regularMarketPrice) return null;

    const price    = meta.regularMarketPrice;
    const prev     = meta.previousClose ?? price;
    const change   = +(price - prev).toFixed(2);
    const changePct = prev ? +((change/prev)*100).toFixed(2) : 0;

    const r  = summary?.quoteSummary?.result?.[0] ?? {};
    const sd = r.summaryDetail ?? {};
    const ks = r.defaultKeyStatistics ?? {};
    const ap = r.assetProfile ?? {};
    const pr = r.price ?? {};

    const mktCap = pr.marketCap?.raw ?? 0;
    const per    = +(sd.trailingPE?.raw ?? ks.trailingPE?.raw ?? 0);
    const pbr    = +(ks.priceToBook?.raw ?? 0);
    const name   = pr.longName ?? pr.shortName ?? meta.shortName ?? ticker;
    const sector = ap.sector ?? ap.industry ?? '';

    return {
      price, change, changePct,
      name, sector, per, pbr,
      marketCap: formatMarketCap(mktCap, 'USD'),
      currency: 'USD', isKR: false,
      high52: meta.fiftyTwoWeekHigh ?? 0,
      low52:  meta.fiftyTwoWeekLow  ?? 0,
    };
  } catch { return null; }
}

// ── 미국 주식 분기 실적 ──
export async function getUSQuarterly(ticker: string) {
  const YF_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'application/json',
    'Referer': 'https://finance.yahoo.com/',
  };
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v10/finance/quoteSummary/${ticker}?modules=incomeStatementHistoryQuarterly,earningsHistory`,
      { headers: YF_HEADERS, cache: 'no-store' }
    );
    if (!res.ok) return [];
    const data = await res.json();
    const r = data?.quoteSummary?.result?.[0] ?? {};
    const stmts: any[] = r.incomeStatementHistoryQuarterly?.incomeStatementHistory ?? [];
    const epsHist: any[] = r.earningsHistory?.history ?? [];
    const epsMap: Record<string,number> = {};
    epsHist.forEach((e:any) => { if (e.period && e.epsActual?.raw != null) epsMap[e.period] = e.epsActual.raw; });

    return stmts.slice(0,8).map((s:any, i:number, arr:any[]) => {
      const date = s.endDate?.fmt ?? '';
      const d    = new Date(date);
      const q    = `${d.getFullYear()}Q${Math.ceil((d.getMonth()+1)/3)}`;
      const rev  = s.totalRevenue?.raw ?? 0;
      const prev = arr[i+4]?.totalRevenue?.raw;
      return {
        quarter:         q,
        revenue:         rev,
        operatingProfit: s.operatingIncome?.raw ?? 0,
        netIncome:       s.netIncome?.raw       ?? 0,
        eps:             epsMap[date]            ?? 0,
        revenueGrowth:   (prev && rev) ? +((rev-prev)/Math.abs(prev)*100).toFixed(1) : undefined,
      };
    });
  } catch { return []; }
}

// ── 뉴스 (Yahoo Finance) ──
export async function getUSNews(ticker: string, name: string) {
  const YF_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    'Accept': 'application/json',
    'Referer': 'https://finance.yahoo.com/',
  };
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(name)}&newsCount=8&quotesCount=0`,
      { headers: YF_HEADERS, cache: 'no-store' }
    );
    if (!res.ok) return [];
    const data = await res.json();
    return (data?.news ?? []).slice(0,5).map((n:any) => ({
      date:  new Date((n.providerPublishTime ?? Date.now()/1000)*1000).toISOString().split('T')[0],
      title: n.title ?? '',
      sentiment: sentimentOf(n.title ?? ''),
    }));
  } catch { return []; }
}

// ── WTI 원유 (Yahoo Finance CL=F) ──
export async function getWTI() {
  const YF_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    'Accept': 'application/json',
    'Referer': 'https://finance.yahoo.com/',
  };
  try {
    const res = await fetch(
      'https://query1.finance.yahoo.com/v8/finance/chart/CL=F?interval=1d&range=1d',
      { headers: YF_HEADERS, cache: 'no-store' }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const meta = data?.chart?.result?.[0]?.meta;
    if (!meta) return null;
    const price = meta.regularMarketPrice ?? 0;
    const prev  = meta.previousClose ?? price;
    return { price: +price.toFixed(2), change: +(price-prev).toFixed(2), changePct: +((price-prev)/prev*100).toFixed(2) };
  } catch { return null; }
}

// ── 유틸 ──
export function formatMarketCap(raw: number, currency: string): string {
  if (!raw) return '-';
  if (currency === 'KRW') {
    if (raw >= 1e12) return `${(raw/1e12).toFixed(1)}조원`;
    if (raw >= 1e8)  return `${(raw/1e8).toFixed(0)}억원`;
    return `${raw.toLocaleString()}원`;
  }
  if (raw >= 1e12) return `$${(raw/1e12).toFixed(2)}T`;
  if (raw >= 1e9)  return `$${(raw/1e9).toFixed(1)}B`;
  return `$${(raw/1e6).toFixed(0)}M`;
}

export function sentimentOf(title: string): 'positive'|'negative'|'neutral' {
  const t = title.toLowerCase();
  const pos = ['상승','급등','호실적','흑자','최대','신고가','반등','매수','상향','성장','수주','surged','beat','gain','record','upgrade','strong','growth','profit','rally'];
  const neg = ['하락','급락','손실','적자','우려','소송','제재','경고','하향','조사','miss','fall','drop','loss','warn','downgrade','weak','decline','risk','plunge'];
  if (pos.some(w => t.includes(w))) return 'positive';
  if (neg.some(w => t.includes(w))) return 'negative';
  return 'neutral';
}

export function predictWeekly(price: number, changePct: number, per: number, currency: string) {
  let direction: 'up'|'down'|'neutral' = 'neutral';
  let confidence = 50;
  if (changePct >  2.0) { direction = 'up';   confidence = 62; }
  else if (changePct >  0.5) { direction = 'up';   confidence = 54; }
  else if (changePct < -2.0) { direction = 'down'; confidence = 61; }
  else if (changePct < -0.5) { direction = 'down'; confidence = 53; }
  if (per > 0 && per < 12) confidence += 5;
  else if (per > 40) confidence -= 5;
  confidence = Math.max(35, Math.min(72, confidence));
  const range = price * 0.045;
  return {
    direction,
    targetLow:  Math.round(direction === 'down' ? price-range : price-range*0.5),
    targetHigh: Math.round(direction === 'up'   ? price+range : price+range*0.5),
    confidence,
    reasoning: direction === 'up'
      ? `최근 ${changePct.toFixed(2)}% 상승 모멘텀 지속. 단기 추세 추종 유효하나 글로벌 매크로 변수 주시 필요.`
      : direction === 'down'
      ? `최근 ${Math.abs(changePct).toFixed(2)}% 하락으로 매도 압력 우세. 주요 지지선 확인 후 반등 여부 주목.`
      : `방향성 불명확한 횡보세. 이번 주 주요 경제지표 발표에 따라 방향 결정될 전망.`,
  };
}
