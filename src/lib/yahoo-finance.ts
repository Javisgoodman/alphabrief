/**
 * Yahoo Finance 무료 API 래퍼 (API 키 불필요)
 * ExchangeRate-API 무료 환율 (API 키 불필요)
 * Vercel 서버 환경에서 정상 동작
 */

const YF_BASE = 'https://query1.finance.yahoo.com';

const HEADERS: Record<string, string> = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept': 'application/json, text/plain, */*',
  'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8',
  'Referer': 'https://finance.yahoo.com/',
};

// 한국어 → 티커
const TICKER_MAP: Record<string, string> = {
  '삼성전자':'005930.KS','삼성':'005930.KS','samsung':'005930.KS',
  '현대차':'005380.KS','현대자동차':'005380.KS','hyundai':'005380.KS',
  'sk하이닉스':'000660.KS','sk하이':'000660.KS','하이닉스':'000660.KS',
  '카카오':'035720.KS','네이버':'035420.KS','naver':'035420.KS',
  '셀트리온':'068270.KS','lg전자':'066570.KS',
  '기아':'000270.KS','기아차':'000270.KS',
  'kb금융':'105560.KS','신한지주':'055550.KS',
  '포스코':'005490.KS','posco':'005490.KS',
  '삼성바이오로직스':'207940.KS','lg에너지솔루션':'373220.KS',
  '현대모비스':'012330.KS','엔씨소프트':'036570.KS',
  '카카오뱅크':'323410.KS','크래프톤':'259960.KS',
};

export function resolveTicker(input: string): string {
  const lower = input.toLowerCase().trim();
  if (TICKER_MAP[lower]) return TICKER_MAP[lower];
  if (/^\d{6}$/.test(input)) return `${input}.KS`;
  return input.toUpperCase();
}

async function yfFetch(url: string): Promise<any> {
  const res = await fetch(url, { headers: HEADERS, next: { revalidate: 300 } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// 현재가 + 기본 정보
export async function getQuote(ticker: string) {
  const data = await yfFetch(`${YF_BASE}/v8/finance/chart/${ticker}?interval=1d&range=1d`);
  const meta = data?.chart?.result?.[0]?.meta;
  if (!meta) throw new Error('데이터 없음');

  const price = meta.regularMarketPrice ?? 0;
  const prev  = meta.previousClose ?? meta.chartPreviousClose ?? price;
  return {
    ticker,
    price,
    change:    +(price - prev).toFixed(2),
    changePct: prev ? +((price - prev) / prev * 100).toFixed(2) : 0,
    high52:    meta.fiftyTwoWeekHigh ?? 0,
    low52:     meta.fiftyTwoWeekLow  ?? 0,
    currency:  meta.currency ?? 'USD',
    shortName: meta.shortName ?? ticker,
    exchange:  meta.exchangeName ?? '',
  };
}

// PER / PBR / 시총 / 섹터
export async function getSummary(ticker: string) {
  const modules = 'summaryDetail,defaultKeyStatistics,assetProfile,price';
  const data = await yfFetch(`${YF_BASE}/v10/finance/quoteSummary/${ticker}?modules=${modules}`);
  const r = data?.quoteSummary?.result?.[0];
  if (!r) return null;
  const sd = r.summaryDetail ?? {};
  const ks = r.defaultKeyStatistics ?? {};
  const ap = r.assetProfile ?? {};
  const pr = r.price ?? {};
  return {
    per:       +(sd.trailingPE?.raw ?? ks.trailingPE?.raw ?? 0),
    pbr:       +(ks.priceToBook?.raw ?? 0),
    marketCap: pr.marketCap?.raw ?? sd.marketCap?.raw ?? 0,
    sector:    ap.sector   ?? pr.sector   ?? '',
    industry:  ap.industry ?? '',
    longName:  pr.longName ?? pr.shortName ?? '',
    currency:  pr.currency ?? '',
  };
}

// 분기 실적 8분기
export async function getEarnings(ticker: string) {
  const modules = 'incomeStatementHistoryQuarterly,earningsHistory';
  const data = await yfFetch(`${YF_BASE}/v10/finance/quoteSummary/${ticker}?modules=${modules}`);
  const r = data?.quoteSummary?.result?.[0];
  if (!r) return [];

  const stmts: any[] = r.incomeStatementHistoryQuarterly?.incomeStatementHistory ?? [];
  const epsHistory: any[] = r.earningsHistory?.history ?? [];
  const epsMap: Record<string, number> = {};
  epsHistory.forEach((e: any) => {
    if (e.period && e.epsActual?.raw != null) epsMap[e.period] = e.epsActual.raw;
  });

  return stmts.slice(0, 8).map((s: any) => {
    const date = s.endDate?.fmt ?? '';
    const d = new Date(date);
    const q = `${d.getFullYear()}Q${Math.ceil((d.getMonth()+1)/3)}`;
    return {
      quarter:         q,
      revenue:         s.totalRevenue?.raw    ?? 0,
      operatingProfit: s.operatingIncome?.raw ?? 0,
      netIncome:       s.netIncome?.raw       ?? 0,
      eps:             epsMap[date]           ?? (s.basicEPS?.raw ?? 0),
    };
  });
}

// 뉴스 5건
export async function getNews(ticker: string, name: string) {
  const q = encodeURIComponent(`${name} ${ticker}`);
  const data = await yfFetch(`${YF_BASE}/v1/finance/search?q=${q}&newsCount=8&quotesCount=0`);
  return (data?.news ?? []).slice(0, 5).map((n: any) => ({
    date:  new Date((n.providerPublishTime ?? 0) * 1000).toISOString().split('T')[0],
    title: n.title ?? '',
    url:   n.link  ?? '',
  }));
}

// 환율 (ExchangeRate-API - 완전 무료, 키 불필요)
export async function getExchangeRates() {
  const endpoints = [
    'https://open.er-api.com/v6/latest/USD',
    'https://api.exchangerate-api.com/v4/latest/USD',
  ];
  for (const url of endpoints) {
    try {
      const res = await fetch(url, { next: { revalidate: 3600 } });
      if (!res.ok) continue;
      const data = await res.json();
      const r = data.rates ?? data.conversion_rates ?? {};
      if (!r.KRW) continue;
      return {
        USD_KRW: Math.round(r.KRW),
        EUR_KRW: r.EUR ? Math.round(r.KRW / r.EUR) : 0,
        JPY_KRW: r.JPY ? +(r.KRW / r.JPY).toFixed(2) : 0,
        CNY_KRW: r.CNY ? +(r.KRW / r.CNY).toFixed(1) : 0,
      };
    } catch { continue; }
  }
  return null;
}

// 유틸
export function formatMarketCap(cap: number, currency: string): string {
  if (!cap) return '-';
  if (currency === 'KRW') {
    if (cap >= 1e12) return `${(cap/1e12).toFixed(1)}조원`;
    if (cap >= 1e8)  return `${(cap/1e8).toFixed(0)}억원`;
    return `${cap.toLocaleString()}원`;
  }
  if (cap >= 1e12) return `$${(cap/1e12).toFixed(2)}T`;
  if (cap >= 1e9)  return `$${(cap/1e9).toFixed(1)}B`;
  return `$${(cap/1e6).toFixed(0)}M`;
}

export function sentimentFromTitle(title: string): 'positive'|'negative'|'neutral' {
  const t = title.toLowerCase();
  const pos = ['상승','급등','호실적','흑자','최대','신고가','반등','매수','상향','beat','surge','jump','gain','record','upgrade','strong','growth','profit'];
  const neg = ['하락','급락','손실','적자','우려','소송','벌금','경고','하향','조사','miss','fall','drop','loss','warn','downgrade','weak','decline','risk'];
  if (pos.some(w => t.includes(w))) return 'positive';
  if (neg.some(w => t.includes(w))) return 'negative';
  return 'neutral';
}

export function predictWeekly(price: number, changePct: number, per: number, currency: string) {
  let direction: 'up'|'down'|'neutral' = 'neutral';
  let confidence = 50;

  if (changePct > 2.5)       { direction = 'up';      confidence = 62; }
  else if (changePct > 0.5)  { direction = 'up';      confidence = 54; }
  else if (changePct < -2.5) { direction = 'down';    confidence = 61; }
  else if (changePct < -0.5) { direction = 'down';    confidence = 53; }
  if (per > 0 && per < 12)   { confidence += 5; }
  else if (per > 35)         { confidence -= 4; }
  confidence = Math.max(35, Math.min(72, confidence));

  const range = price * 0.045;
  const reasoning =
    direction === 'up'
      ? `최근 ${changePct.toFixed(1)}% 상승 모멘텀 유지 중. 단기 추세 추종 유효하나 글로벌 매크로 변수 주시 필요.`
      : direction === 'down'
      ? `최근 ${Math.abs(changePct).toFixed(1)}% 하락으로 매도 압력 우세. 주요 지지선 확인 후 반등 여부 주목.`
      : `방향성 불명확한 횡보세. 이번 주 경제지표 결과에 따라 방향 결정될 전망.`;

  return {
    direction,
    targetLow:  Math.round(direction === 'down' ? price - range : price - range * 0.5),
    targetHigh: Math.round(direction === 'up'   ? price + range : price + range * 0.5),
    confidence,
    reasoning,
  };
}
