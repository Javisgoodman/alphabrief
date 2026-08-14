/**
 * 네이버 금융 스크래퍼
 * Vercel 서버사이드에서 실행 — 네이버 금융 HTML/JSON 파싱
 */
import yahooFinance from 'yahoo-finance2';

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

// 숫자/단위(쉼표, "배", "%", "조", "억" 등)가 섞인 네이버 응답값에서 숫자만 추출
function parseNum(v: unknown): number {
  if (v == null) return 0;
  const s = String(v).replace(/,/g, '').match(/-?\d+\.?\d*/);
  return s ? parseFloat(s[0]) : 0;
}

// 네이버 종목명 자동완성 — KR_MAP에 없는 임의의 한글 종목명도 코드로 변환
async function naverAutoComplete(query: string): Promise<{ code: string; name: string } | null> {
  try {
    const json = await navFetch(
      `https://m.stock.naver.com/front-api/search/autoComplete?query=${encodeURIComponent(query)}&target=stock`,
      true
    );
    if (!json) return null;
    const d = JSON.parse(json);
    const items: any[] = d?.result?.items ?? [];
    const stock = items.find((it: any) => it.code && /^\d{6}$/.test(it.code));
    return stock ? { code: stock.code, name: stock.name ?? query } : null;
  } catch { return null; }
}

// Yahoo Finance 종목 검색 — 회사 영문명("apple" 등)도 티커로 변환
async function yahooSearchTicker(query: string): Promise<string | null> {
  try {
    const result = await yahooFinance.search(query, { quotesCount: 5, newsCount: 0 } as any);
    const quotes = (result?.quotes ?? []) as any[];
    const match = quotes.find(
      (q) => q.isYahooFinance && (q.quoteType === 'EQUITY' || q.quoteType === 'ETF') && q.symbol
    );
    return match?.symbol ?? null;
  } catch { return null; }
}

export async function resolveTicker(input: string): Promise<{ code: string; isKR: boolean }> {
  const trimmed = input.trim();
  const lower = trimmed.toLowerCase();

  // 1) 한국어 이름 고정 매핑 (네트워크 없이 즉시 처리)
  if (KR_MAP[lower]) return { code: KR_MAP[lower], isKR: true };

  // 2) 6자리 숫자 → KRX 코드
  if (/^\d{6}$/.test(trimmed)) return { code: trimmed, isKR: true };

  // 3) 한글이 포함된 임의의 종목명 → 네이버 자동완성으로 코드 조회
  if (/[가-힣]/.test(trimmed)) {
    const found = await naverAutoComplete(trimmed);
    if (found) return { code: found.code, isKR: true };
  }

  const upper = trimmed.toUpperCase();

  // 4) 잘 알려진 미국 티커 목록에 있으면 즉시 처리
  if (US_TICKERS.has(upper)) return { code: upper, isKR: false };

  // 5) 영문 입력 → Yahoo Finance 검색으로 티커 확정 (예: "apple" → AAPL)
  if (/[a-zA-Z]/.test(trimmed)) {
    const yTicker = await yahooSearchTicker(trimmed);
    if (yTicker) return { code: yTicker, isKR: false };
  }

  // 6) 짧은 영문 대문자 조합이면 티커로 간주
  if (/^[A-Z]{1,5}(\.[A-Z])?$/.test(upper)) return { code: upper, isKR: false };

  // 7) 최종 폴백: KRX 코드로 가정 (찾지 못하면 라우트에서 명확한 오류 메시지 반환)
  return { code: trimmed, isKR: true };
}

// ── 네이버 금융: 한국 주식 현재가 + 기본 정보 ──
export async function getKRStock(code: string) {
  let price = 0, change = 0, changePct = 0, name = '', marketCap = '-', per = 0, pbr = 0;

  // 1) 실시간 시세 (가격/등락) — 공개 polling API, 가장 안정적
  const rtJson = await navFetch(`https://polling.finance.naver.com/api/realtime/domestic/stock/${code}`, true);
  if (rtJson) {
    try {
      const d = JSON.parse(rtJson);
      const row = d?.datas?.[0];
      if (row) {
        price     = parseNum(row.closePrice);
        change    = parseNum(row.compareToPreviousClosePrice);
        changePct = parseNum(row.fluctuationsRatio);
        name      = row.stockName || name;
      }
    } catch { /* fallthrough */ }
  }

  // 2) 종합 스냅샷 — 종목명, PER, PBR, 시가총액
  const integJson = await navFetch(`https://m.stock.naver.com/api/stock/${code}/integration`, true);
  if (integJson) {
    try {
      const d = JSON.parse(integJson);
      name = name || d.stockName || d.stockNameEng || name;
      const infos: any[] = d.totalInfos ?? [];
      const findInfo = (key: string) => infos.find((i: any) => i.code === key)?.value;

      const perRaw = findInfo('per');
      const pbrRaw = findInfo('pbr');
      const capRaw = findInfo('marketValue');
      if (perRaw) per = parseNum(perRaw);
      if (pbrRaw) pbr = parseNum(pbrRaw);
      if (capRaw) marketCap = String(capRaw).trim(); // 네이버가 이미 "OO조 OO억" 형태로 포맷해서 내려줌

      if (!price) {
        const lastClose = findInfo('lastClosePrice');
        if (lastClose) price = parseNum(lastClose);
      }
    } catch { /* fallthrough */ }
  }

  // 3) 최종 폴백: 구버전 PC HTML 파싱 (위 JSON API가 모두 실패한 경우에만)
  if (!price) {
    const html = await navFetch(`https://finance.naver.com/item/main.nhn?code=${code}`);
    if (html) {
      const priceMatch = html.match(/id="_nowVal"[^>]*>([\d,]+)</);
      const changeMatch = html.match(/id="_diff"[^>]*>([\d,.]+)</);
      const nameMatch = html.match(/class="wrap_company"[^>]*>[\s\S]*?<h2[^>]*><a[^>]*>([^<]+)</);
      if (priceMatch) price = parseNum(priceMatch[1]);
      if (changeMatch) change = parseNum(changeMatch[1]);
      if (nameMatch) name = name || nameMatch[1].trim();
      if (price && change) changePct = +((change / (price - change)) * 100).toFixed(2);
    }
  }

  return { price, change, changePct, name, marketCap, per, pbr, currency: 'KRW', isKR: true };
}

// ── 네이버 금융: 분기 실적 ──
export async function getKRQuarterly(code: string) {
  // 1) 모바일 재무 API — 구조화된 JSON (우선 사용)
  const json = await navFetch(`https://m.stock.naver.com/api/stock/${code}/finance/quarter`, true);
  if (json) {
    try {
      const d = JSON.parse(json);
      const info = d?.financeInfo ?? d;
      const titles: any[] = info?.trTitleList ?? [];
      const rows: any[] = info?.rowList ?? [];

      if (titles.length && rows.length) {
        const findRow = (...keywords: string[]) =>
          rows.find((r: any) => keywords.some((k) => (r.title || '').includes(k)));
        const revRow = findRow('매출액');
        const opRow  = findRow('영업이익');
        const niRow  = findRow('당기순이익', '순이익');
        const epsRow = findRow('EPS');

        const getVal = (row: any, key: string | undefined): number => {
          if (!row || !key) return 0;
          const raw = row.columns?.[key]?.value;
          return raw != null && raw !== '' ? parseNum(raw) : 0;
        };

        // 예측치(isConsensus === 'Y') 제외, 최신 분기가 먼저 오도록 정렬 (YoY 계산용으로 여유있게 확보)
        const actual = titles.filter((t: any) => t.isConsensus !== 'Y');
        const ordered = actual.slice(-12).reverse();

        const built = ordered.map((t: any, i: number) => {
          const rawTitle: string = t.title || '';
          const m = rawTitle.match(/(\d{4})\.(\d{1,2})/);
          let quarter = rawTitle.replace(/\.$/, '');
          if (m) {
            const mm = parseInt(m[2], 10);
            quarter = `${m[1]}Q${Math.ceil(mm / 3)}`;
          }
          const revenue = getVal(revRow, t.key);
          const prevYearRevenue = getVal(revRow, ordered[i + 4]?.key);
          return {
            quarter,
            revenue:         revenue * 1e8, // 억원 → 원
            operatingProfit: getVal(opRow, t.key) * 1e8,
            netIncome:       getVal(niRow, t.key) * 1e8,
            eps:             getVal(epsRow, t.key),
            revenueGrowth:   (ordered[i + 4] && revenue)
              ? +(((revenue - prevYearRevenue) / Math.abs(prevYearRevenue || 1)) * 100).toFixed(1)
              : undefined,
          };
        });

        const result = built.slice(0, 8);
        if (result.some((r) => r.revenue !== 0 || r.operatingProfit !== 0)) return result;
      }
    } catch { /* fallthrough to legacy HTML parsing */ }
  }

  // 2) 폴백: 구버전 HTML 테이블 파싱
  return getKRQuarterlyLegacyHTML(code);
}

async function getKRQuarterlyLegacyHTML(code: string) {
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

// ── 미국 주식: Yahoo Finance ──
// 참고: Yahoo는 2024년경부터 query1/query2 API에 crumb/cookie 인증을 요구하도록 정책을 바꿔,
// 단순 fetch 호출은 401(Invalid Crumb)로 실패한다. `yahoo-finance2` 라이브러리가 이 인증
// 핸드셰이크를 자동으로 처리해주므로 원시 fetch 대신 이 라이브러리를 사용한다.
export async function getUSStock(ticker: string) {
  try {
    const quote = await yahooFinance.quote(ticker);
    if (!quote || quote.regularMarketPrice == null) return null;

    const price = quote.regularMarketPrice;
    const prevClose = quote.regularMarketPreviousClose ?? price;
    const change = quote.regularMarketChange != null
      ? +quote.regularMarketChange.toFixed(2)
      : +(price - prevClose).toFixed(2);
    const changePct = quote.regularMarketChangePercent != null
      ? +quote.regularMarketChangePercent.toFixed(2)
      : (prevClose ? +((change / prevClose) * 100).toFixed(2) : 0);

    let sector = '';
    try {
      const profile = await yahooFinance.quoteSummary(ticker, { modules: ['assetProfile'] });
      sector = profile?.assetProfile?.sector || profile?.assetProfile?.industry || '';
    } catch { /* 섹터 정보는 부가 정보이므로 실패해도 무시 */ }

    return {
      price, change, changePct,
      name:   quote.longName || quote.shortName || ticker,
      sector,
      per:    quote.trailingPE ?? 0,
      pbr:    quote.priceToBook ?? 0,
      marketCap: formatMarketCap(quote.marketCap ?? 0, 'USD'),
      currency: 'USD', isKR: false,
      high52: quote.fiftyTwoWeekHigh ?? 0,
      low52:  quote.fiftyTwoWeekLow  ?? 0,
    };
  } catch (e) {
    console.error('getUSStock error:', (e as Error).message);
    return null;
  }
}

// ── 미국 주식 분기 실적 ──
export async function getUSQuarterly(ticker: string) {
  try {
    const summary = await yahooFinance.quoteSummary(ticker, {
      modules: ['incomeStatementHistoryQuarterly', 'earningsHistory'],
    });
    const stmts: any[] = summary?.incomeStatementHistoryQuarterly?.incomeStatementHistory ?? [];
    const epsHistory: any[] = summary?.earningsHistory?.history ?? [];

    return stmts.slice(0, 8).map((s: any, i: number, arr: any[]) => {
      const date = s.endDate ? new Date(s.endDate) : new Date();
      const q = `${date.getFullYear()}Q${Math.ceil((date.getMonth() + 1) / 3)}`;
      const rev = s.totalRevenue ?? 0;
      const prevYearRev = arr[i + 4]?.totalRevenue;
      return {
        quarter: q,
        revenue: rev,
        operatingProfit: s.operatingIncome ?? 0,
        netIncome: s.netIncome ?? 0,
        eps: findClosestEps(epsHistory, date),
        revenueGrowth: (prevYearRev && rev)
          ? +(((rev - prevYearRev) / Math.abs(prevYearRev)) * 100).toFixed(1)
          : undefined,
      };
    });
  } catch (e) {
    console.error('getUSQuarterly error:', (e as Error).message);
    return [];
  }
}

// 분기 종료일(endDate)과 가장 가까운 EPS 발표 기록을 매칭 (기존 코드는 문자열 비교라 항상 실패했음)
function findClosestEps(epsHistory: any[], targetDate: Date): number {
  let closest = 0;
  let minDiff = Infinity;
  for (const e of epsHistory) {
    if (e?.quarter && e.epsActual != null) {
      const diff = Math.abs(new Date(e.quarter).getTime() - targetDate.getTime());
      if (diff < minDiff) { minDiff = diff; closest = e.epsActual; }
    }
  }
  return closest;
}

// ── 뉴스 (Yahoo Finance) ──
export async function getUSNews(ticker: string, name: string) {
  try {
    const result = await yahooFinance.search(name || ticker, { newsCount: 8, quotesCount: 0 } as any);
    const news: any[] = (result?.news ?? []) as any[];
    return news.slice(0, 5).map((n: any) => ({
      date: n.providerPublishTime
        ? new Date(n.providerPublishTime).toISOString().split('T')[0]
        : new Date().toISOString().split('T')[0],
      title: n.title ?? '',
      sentiment: sentimentOf(n.title ?? ''),
    }));
  } catch (e) {
    console.error('getUSNews error:', (e as Error).message);
    return [];
  }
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
