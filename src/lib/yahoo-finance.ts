// Yahoo Finance 비공식 API - API 키 불필요
// 티커 심볼 매핑 (한국어 → 티커)
const TICKER_MAP: Record<string, string> = {
  '삼성전자': '005930.KS',
  '삼성': '005930.KS',
  'samsung': '005930.KS',
  '현대차': '005380.KS',
  '현대자동차': '005380.KS',
  'hyundai': '005380.KS',
  'sk하이닉스': '000660.KS',
  'sk하이': '000660.KS',
  '하이닉스': '000660.KS',
  'lg에너지솔루션': '373220.KS',
  '카카오': '035720.KS',
  '네이버': '035420.KS',
  'naver': '035420.KS',
  '셀트리온': '068270.KS',
  'lg전자': '066570.KS',
  '기아': '000270.KS',
  '포스코': '005490.KS',
  'kb금융': '105560.KS',
  '신한지주': '055550.KS',
};

export function resolveTicker(input: string): string {
  const lower = input.toLowerCase().trim();
  if (TICKER_MAP[lower]) return TICKER_MAP[lower];
  // 이미 티커처럼 보이면 그대로 사용
  if (/^[A-Z]{1,5}(\.(KS|KQ))?$/.test(input.toUpperCase())) {
    return input.toUpperCase();
  }
  // 숫자 6자리면 KRX 종목
  if (/^\d{6}$/.test(input)) return `${input}.KS`;
  return input.toUpperCase();
}

export interface YFQuote {
  symbol: string;
  shortName: string;
  longName: string;
  regularMarketPrice: number;
  regularMarketChange: number;
  regularMarketChangePercent: number;
  regularMarketVolume: number;
  marketCap: number;
  trailingPE: number;
  priceToBook: number;
  fiftyTwoWeekHigh: number;
  fiftyTwoWeekLow: number;
  currency: string;
  sector: string;
  industry: string;
}

export interface YFEarning {
  date: string;
  epsActual: number | null;
  epsEstimate: number | null;
  revenueActual: number | null;
  revenueEstimate: number | null;
}

export async function fetchQuote(ticker: string): Promise<YFQuote | null> {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?interval=1d&range=1d`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      next: { revalidate: 300 }, // 5분 캐시
    });
    if (!res.ok) return null;
    const data = await res.json();
    const meta = data?.chart?.result?.[0]?.meta;
    if (!meta) return null;

    return {
      symbol: ticker,
      shortName: meta.shortName || ticker,
      longName: meta.longName || meta.shortName || ticker,
      regularMarketPrice: meta.regularMarketPrice || 0,
      regularMarketChange: meta.regularMarketPrice - meta.previousClose || 0,
      regularMarketChangePercent: ((meta.regularMarketPrice - meta.previousClose) / meta.previousClose) * 100 || 0,
      regularMarketVolume: meta.regularMarketVolume || 0,
      marketCap: 0,
      trailingPE: 0,
      priceToBook: 0,
      fiftyTwoWeekHigh: meta.fiftyTwoWeekHigh || 0,
      fiftyTwoWeekLow: meta.fiftyTwoWeekLow || 0,
      currency: meta.currency || 'KRW',
      sector: '',
      industry: '',
    };
  } catch {
    return null;
  }
}

export async function fetchSummary(ticker: string): Promise<Partial<YFQuote> | null> {
  try {
    const url = `https://query1.finance.yahoo.com/v10/finance/quoteSummary/${ticker}?modules=summaryDetail,assetProfile,defaultKeyStatistics`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const result = data?.quoteSummary?.result?.[0];
    if (!result) return null;

    const sd = result.summaryDetail || {};
    const ap = result.assetProfile || {};
    const ks = result.defaultKeyStatistics || {};

    return {
      marketCap: sd.marketCap?.raw || 0,
      trailingPE: sd.trailingPE?.raw || ks.trailingPE?.raw || 0,
      priceToBook: ks.priceToBook?.raw || 0,
      sector: ap.sector || '',
      industry: ap.industry || '',
    };
  } catch {
    return null;
  }
}

export async function fetchEarnings(ticker: string): Promise<YFEarning[]> {
  try {
    const url = `https://query1.finance.yahoo.com/v10/finance/quoteSummary/${ticker}?modules=earnings,earningsHistory`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return [];
    const data = await res.json();
    const result = data?.quoteSummary?.result?.[0];
    if (!result) return [];

    const history = result.earningsHistory?.history || [];
    return history.slice(-8).map((h: any) => ({
      date: h.period || '',
      epsActual: h.epsActual?.raw ?? null,
      epsEstimate: h.epsEstimate?.raw ?? null,
      revenueActual: null,
      revenueEstimate: null,
    }));
  } catch {
    return [];
  }
}

export async function fetchNews(ticker: string): Promise<{ date: string; title: string; url: string }[]> {
  try {
    const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${ticker}&newsCount=6&quotesCount=0`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      next: { revalidate: 900 },
    });
    if (!res.ok) return [];
    const data = await res.json();
    const news = data?.news || [];
    return news.slice(0, 5).map((n: any) => ({
      date: new Date(n.providerPublishTime * 1000).toISOString().split('T')[0],
      title: n.title || '',
      url: n.link || '',
    }));
  } catch {
    return [];
  }
}

export function formatMarketCap(cap: number, currency: string): string {
  if (!cap) return '-';
  if (currency === 'KRW') {
    if (cap >= 1e12) return `${(cap / 1e12).toFixed(1)}조원`;
    if (cap >= 1e8) return `${(cap / 1e8).toFixed(0)}억원`;
    return `${cap.toLocaleString()}원`;
  }
  if (cap >= 1e12) return `$${(cap / 1e12).toFixed(2)}T`;
  if (cap >= 1e9) return `$${(cap / 1e9).toFixed(1)}B`;
  return `$${(cap / 1e6).toFixed(0)}M`;
}
