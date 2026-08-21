/**
 * 네이버 금융 스크래퍼 + 해외주식(Finnhub/SEC EDGAR)
 * Vercel 서버사이드에서 실행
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

// stock.naver.com 계열(신버전 폴링 API)은 finance.naver.com과 별도 호스트라 Referer를 맞춰준다
const STOCK_NAVER_HEADERS = {
  ...NAV_HEADERS,
  'Referer': 'https://stock.naver.com/',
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

// ── Finnhub API 공통 ──
const FINNHUB_BASE = 'https://finnhub.io/api/v1';

function finnhubKey(): string | null {
  return process.env.FINNHUB_API_KEY || null;
}

async function finnhubFetch(path: string, params: Record<string, string> = {}): Promise<any | null> {
  const key = finnhubKey();
  if (!key) {
    console.error('FINNHUB_API_KEY 환경변수가 설정되어 있지 않습니다.');
    return null;
  }
  try {
    const qs = new URLSearchParams({ ...params, token: key }).toString();
    const res = await fetch(`${FINNHUB_BASE}${path}?${qs}`, { cache: 'no-store' });
    if (!res.ok) {
      console.error(`Finnhub ${path} 요청 실패: ${res.status}`);
      return null;
    }
    return await res.json();
  } catch (e) {
    console.error(`Finnhub ${path} 오류:`, (e as Error).message);
    return null;
  }
}

// Finnhub 종목 검색 — 회사 영문명("apple" 등)도 티커로 변환
async function finnhubSearchTicker(query: string): Promise<string | null> {
  const data = await finnhubFetch('/search', { q: query });
  const results: any[] = data?.result ?? [];
  // "BRK.A" 같은 미국식 클래스 주식은 허용하되, ".KS" ".T" 같은 해외 거래소 접미사는 제외
  const isUSStyle = (sym: string) => {
    const parts = String(sym).split('.');
    return parts.length === 1 || (parts.length === 2 && /^[A-Z]$/.test(parts[1]));
  };
  const match = results.find((r: any) => r.type === 'Common Stock' && r.symbol && isUSStyle(r.symbol));
  return match?.symbol ?? null;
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

  // 5) 영문 입력 → Finnhub 검색으로 티커 확정 (예: "apple" → AAPL)
  if (/[a-zA-Z]/.test(trimmed)) {
    const ticker = await finnhubSearchTicker(trimmed);
    if (ticker) return { code: ticker, isKR: false };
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

// ── 넥스트레이드(NXT) 당일 시세 ──
// KRX와 별도로 운영되는 대체거래소(ATS)로, 국내 정규장 시간 전후(08:00~09:00, 15:30~20:00 등)에도
// 거래가 이어진다. stock.naver.com의 폴링 API를 사용하며, 해당 종목이 NXT에서 거래되지 않으면
// null을 반환한다.
export async function getKRStockNXT(code: string) {
  try {
    const res = await fetch(
      `https://stock.naver.com/api/polling/domestic/NXT/stock?itemCodes=${code}`,
      { headers: STOCK_NAVER_HEADERS, cache: 'no-store' }
    );
    if (!res.ok) return null;
    const json = await res.json();
    const rows: any[] = Array.isArray(json) ? json : (json?.datas ?? []);
    const row = rows?.[0];
    if (!row) return null;

    const price = parseNum(row.closePrice ?? row.nowVal ?? row.price);
    if (!price) return null;
    const change = parseNum(row.compareToPreviousClosePrice ?? row.compareToPreviousPrice ?? row.diff);
    const changePct = parseNum(row.fluctuationsRatio ?? row.fluctuationRate ?? row.changeRate);

    return { price, change, changePct };
  } catch (e) {
    console.error('getKRStockNXT error:', (e as Error).message);
    return null;
  }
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

        // 예측치(isConsensus === 'Y') 중 "아직 끝나지 않은 미래 분기"만 제외한다.
        // 네이버는 이미 종료된 분기라도 정식 수치가 확정되기 전까지 isConsensus 플래그를
        // 곧바로 내리지 않는 경우가 많아, 이 플래그만으로 거르면 "이미 잠정실적을 발표한
        // 분기"가 화면에서 통째로 빠지는 문제가 있었다. 분기 종료일이 오늘보다 과거/오늘이면
        // (즉 실제로 발표될 시점이 지났으면) isConsensus 여부와 무관하게 포함시킨다.
        const now = new Date();
        const quarterEndDate = (rawTitle: string): Date | null => {
          const m = rawTitle.match(/(\d{4})\.(\d{1,2})/);
          if (!m) return null;
          const year = parseInt(m[1], 10);
          const month = parseInt(m[2], 10); // 분기 마지막 달 (3/6/9/12)
          return new Date(year, month, 0); // 해당 월의 마지막 날
        };
        const actual = titles.filter((t: any) => {
          if (t.isConsensus !== 'Y') return true;
          const end = quarterEndDate(t.title || '');
          return !!end && end.getTime() <= now.getTime();
        });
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
            // 정식 확정 전 잠정치일 가능성이 있는 분기(이미 발표는 됐지만 isConsensus 플래그가
            // 아직 'Y'로 남아있는 경우) — 프론트에서 "잠정치" 표시에 사용
            isPreliminary:   t.isConsensus === 'Y',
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
      isPreliminary:   false,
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

export function hasFinnhubKey(): boolean {
  return !!process.env.FINNHUB_API_KEY;
}

// ── 미국 주식: Finnhub ──
// 참고: Yahoo 비공식 API는 Vercel 등 클라우드/서버리스 IP를 자주 차단해 신뢰할 수 없었다.
// Finnhub은 공식 발급 API 키 기반이라 이런 차단 문제가 없다.
export async function getUSStock(ticker: string) {
  try {
    const quote = await finnhubFetch('/quote', { symbol: ticker });
    // Finnhub은 존재하지 않는 티커도 200과 함께 전부 0인 객체를 반환하므로 c===0이면 미존재로 간주
    if (!quote || !quote.c) return null;

    const price = quote.c;
    const change = quote.d ?? 0;
    const changePct = quote.dp ?? 0;

    const [profile, metricData] = await Promise.all([
      finnhubFetch('/stock/profile2', { symbol: ticker }),
      finnhubFetch('/stock/metric', { symbol: ticker, metric: 'all' }),
    ]);

    const m = metricData?.metric ?? {};
    const per = m.peBasicExclExtraTTM ?? m.peExclExtraTTM ?? m.peTTM ?? 0;
    const pbr = m.pbQuarterly ?? m.pbAnnual ?? 0;
    const high52 = m['52WeekHigh'] ?? 0;
    const low52 = m['52WeekLow'] ?? 0;
    const marketCapMillion = profile?.marketCapitalization ?? 0; // Finnhub 단위: 백만 달러

    return {
      price, change, changePct,
      name:   profile?.name || ticker,
      sector: profile?.finnhubIndustry || '',
      per:    per || 0,
      pbr:    pbr || 0,
      marketCap: formatMarketCap(marketCapMillion * 1e6, 'USD'),
      currency: 'USD', isKR: false,
      high52, low52,
    };
  } catch (e) {
    console.error('getUSStock error:', (e as Error).message);
    return null;
  }
}

// ── SEC EDGAR (미국 증권거래위원회 공식 무료 API, 키 불필요) ──
// Finnhub 무료 티어는 "Financials as Reported"(분기 재무제표)를 포함하지 않으므로,
// 분기 매출/영업이익/순이익은 SEC의 XBRL 공시 데이터에서 직접 가져온다.
const SEC_HEADERS = { 'User-Agent': 'AlphaBrief-Dashboard contact@alphabrief.app' };

let tickerCikCache: Record<string, string> | null = null;
async function getCik(ticker: string): Promise<string | null> {
  try {
    if (!tickerCikCache) {
      const res = await fetch('https://www.sec.gov/files/company_tickers.json', {
        headers: SEC_HEADERS,
        cache: 'no-store',
      });
      if (!res.ok) return null;
      const data = await res.json();
      const map: Record<string, string> = {};
      Object.values(data as Record<string, any>).forEach((row: any) => {
        if (row?.ticker) map[String(row.ticker).toUpperCase()] = String(row.cik_str).padStart(10, '0');
      });
      tickerCikCache = map;
    }
    return tickerCikCache[ticker.toUpperCase()] ?? null;
  } catch { return null; }
}

// 기업은 회계 태그(us-gaap 개념)를 시간이 지나며 바꾸는 경우가 많다
// (예: 애플은 ASC606 도입 후 SalesRevenueNet → RevenueFromContractWithCustomerExcludingAssessedTax로 전환).
// 예전에는 첫 번째로 데이터가 있는 태그 하나만 사용했기 때문에, 오래된 태그에 소량의
// 과거 데이터만 남아있어도 그것을 최신 데이터인 것처럼 반환해 2017~2018년치가 표시되는
// 버그가 있었다. 이제는 모든 후보 태그를 병렬로 조회한 뒤 결과를 합쳐서, 태그 전환 시점과
// 무관하게 최신 분기까지의 전체 이력을 확보한다.
async function secConcept(cik: string, tags: string[]): Promise<any[]> {
  const results = await Promise.all(tags.map(async (tag) => {
    try {
      const res = await fetch(`https://data.sec.gov/api/xbrl/companyconcept/CIK${cik}/us-gaap/${tag}.json`, {
        headers: SEC_HEADERS,
        cache: 'no-store',
      });
      if (!res.ok) return [];
      const data = await res.json();
      return (data?.units?.USD ?? []) as any[];
    } catch {
      return [];
    }
  }));
  return results.flat();
}

// SEC XBRL 데이터에는 3개월/6개월/9개월/12개월 누적치가 섞여 있으므로
// 구간 길이가 약 3개월(80~100일)인 항목만 골라 "단일 분기" 수치로 사용한다.
function quarterlyEntries(entries: any[]) {
  const seen = new Map<string, any>();
  for (const e of entries) {
    if (!e.start || !e.end || e.val == null) continue;
    const days = (new Date(e.end).getTime() - new Date(e.start).getTime()) / 86400000;
    if (days < 80 || days > 100) continue;
    const prev = seen.get(e.end);
    if (!prev || (e.filed && prev.filed && e.filed > prev.filed)) seen.set(e.end, e);
  }
  return Array.from(seen.values()).sort((a, b) => String(b.end).localeCompare(String(a.end)));
}

// ── 미국 주식 분기 실적 (매출/영업이익/순이익: SEC EDGAR, EPS: Finnhub) ──
export async function getUSQuarterly(ticker: string) {
  try {
    const cik = await getCik(ticker);
    if (!cik) return [];

    const [revRaw, opRaw, niRaw, earningsData] = await Promise.all([
      secConcept(cik, ['Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'SalesRevenueNet']),
      secConcept(cik, ['OperatingIncomeLoss']),
      secConcept(cik, ['NetIncomeLoss', 'ProfitLoss']),
      finnhubFetch('/stock/earnings', { symbol: ticker }),
    ]);

    const revQ = quarterlyEntries(revRaw);
    if (!revQ.length) return [];
    const opQ = quarterlyEntries(opRaw);
    const niQ = quarterlyEntries(niRaw);
    const epsHistory: any[] = Array.isArray(earningsData) ? earningsData : [];

    const findByEnd = (list: any[], end: string) => list.find((e) => e.end === end)?.val ?? 0;
    const findEps = (endDate: string): number => {
      let closest = 0, minDiff = Infinity;
      const target = new Date(endDate).getTime();
      for (const e of epsHistory) {
        if (e?.period && e.actual != null) {
          const diff = Math.abs(new Date(e.period).getTime() - target);
          if (diff < minDiff) { minDiff = diff; closest = e.actual; }
        }
      }
      return closest;
    };

    const top = revQ.slice(0, 12); // YoY 성장률 계산 여유분 확보 후 8개만 반환
    const built = top.map((e: any, i: number) => {
      const d = new Date(e.end);
      const quarter = `${d.getFullYear()}Q${Math.ceil((d.getMonth() + 1) / 3)}`;
      const revenue = e.val ?? 0;
      const prevYearRev = top[i + 4]?.val;
      return {
        quarter,
        revenue,
        operatingProfit: findByEnd(opQ, e.end),
        netIncome: findByEnd(niQ, e.end),
        eps: findEps(e.end),
        revenueGrowth: (top[i + 4] && revenue)
          ? +(((revenue - prevYearRev) / Math.abs(prevYearRev)) * 100).toFixed(1)
          : undefined,
      };
    });

    return built.slice(0, 8);
  } catch (e) {
    console.error('getUSQuarterly error:', (e as Error).message);
    return [];
  }
}

// ── 뉴스 (Finnhub) ──
export async function getUSNews(ticker: string, _name: string) {
  try {
    const to = new Date();
    const from = new Date(to.getTime() - 14 * 24 * 60 * 60 * 1000);
    const fmt = (d: Date) => d.toISOString().split('T')[0];
    const data = await finnhubFetch('/company-news', { symbol: ticker, from: fmt(from), to: fmt(to) });
    const news: any[] = Array.isArray(data) ? data : [];
    return news.slice(0, 5).map((n: any) => ({
      date: n.datetime
        ? new Date(n.datetime * 1000).toISOString().split('T')[0]
        : new Date().toISOString().split('T')[0],
      title: n.headline ?? '',
      sentiment: sentimentOf(n.headline ?? ''),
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
