import { NextRequest, NextResponse } from 'next/server';

// 한국어 종목명 → 티커
const TICKER_MAP: Record<string, string> = {
  '삼성전자':'005930.KS','삼성':'005930.KS','samsung':'005930.KS','005930':'005930.KS',
  'sk하이닉스':'000660.KS','sk하이':'000660.KS','하이닉스':'000660.KS','000660':'000660.KS',
  '현대차':'005380.KS','현대자동차':'005380.KS','현대':'005380.KS','005380':'005380.KS',
  '카카오':'035720.KS','kakao':'035720.KS','035720':'035720.KS',
  '네이버':'035420.KS','naver':'035420.KS','035420':'035420.KS',
  '기아':'000270.KS','기아차':'000270.KS','000270':'000270.KS',
  '포스코':'005490.KS','005490':'005490.KS',
  'kb금융':'105560.KS','105560':'105560.KS',
  '신한지주':'055550.KS','055550':'055550.KS',
  'lg전자':'066570.KS','066570':'066570.KS',
  '삼성바이오로직스':'207940.KS','207940':'207940.KS',
  'lg에너지솔루션':'373220.KS','373220':'373220.KS',
  '현대모비스':'012330.KS','012330':'012330.KS',
  'apple':'AAPL','aapl':'AAPL','애플':'AAPL',
  'nvidia':'NVDA','nvda':'NVDA','엔비디아':'NVDA',
  'tesla':'TSLA','tsla':'TSLA','테슬라':'TSLA',
  'microsoft':'MSFT','msft':'MSFT','마이크로소프트':'MSFT',
  'amazon':'AMZN','amzn':'AMZN','아마존':'AMZN',
  'google':'GOOGL','googl':'GOOGL','구글':'GOOGL',
  'meta':'META','메타':'META',
  'netflix':'NFLX','nflx':'NFLX','넷플릭스':'NFLX',
};

function resolveTicker(input: string): string {
  const lower = input.toLowerCase().trim();
  if (TICKER_MAP[lower]) return TICKER_MAP[lower];
  if (/^\d{6}$/.test(input)) return `${input}.KS`;
  return input.toUpperCase();
}

function fmtMarketCap(raw: number, currency: string): string {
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

function toQuarter(dateStr: string): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return `${d.getFullYear()}Q${Math.ceil((d.getMonth()+1)/3)}`;
}

function sentimentOf(title: string): 'positive'|'negative'|'neutral' {
  const t = title.toLowerCase();
  const pos = ['상승','급등','호실적','흑자','최대','신고가','반등','매수','상향','성장','수주','beat','surge','jump','gain','record','upgrade','strong','growth','profit','soar'];
  const neg = ['하락','급락','손실','적자','우려','소송','벌금','경고','하향','조사','제재','miss','fall','drop','loss','warn','downgrade','weak','decline','risk','plunge'];
  if (pos.some(w => t.includes(w))) return 'positive';
  if (neg.some(w => t.includes(w))) return 'negative';
  return 'neutral';
}

const YF_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Accept': 'application/json, text/plain, */*',
  'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8',
  'Referer': 'https://finance.yahoo.com/',
  'Origin': 'https://finance.yahoo.com',
};

// 모든 fetch는 cache: 'no-store' → 항상 최신 데이터
async function yfGet(url: string) {
  try {
    const res = await fetch(url, { headers: YF_HEADERS, cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}

export async function POST(req: NextRequest) {
  const { company } = await req.json();
  if (!company?.trim()) return NextResponse.json({ error: '기업명을 입력해주세요.' }, { status: 400 });

  const ticker = resolveTicker(company);

  // 1) 주가 (chart API)
  const chartData = await yfGet(
    `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?interval=1d&range=5d`
  );
  const meta = chartData?.chart?.result?.[0]?.meta;
  if (!meta?.regularMarketPrice) {
    return NextResponse.json({
      error: `"${company}" 종목을 찾을 수 없습니다.\n예시: 삼성전자, 현대차, SK하이닉스, AAPL, NVDA, TSLA`
    }, { status: 404 });
  }

  const price    = meta.regularMarketPrice;
  const prev     = meta.previousClose ?? meta.chartPreviousClose ?? price;
  const change   = +(price - prev).toFixed(price > 10000 ? 0 : 2);
  const changePct = prev ? +((price - prev) / prev * 100).toFixed(2) : 0;
  const currency  = meta.currency ?? 'USD';
  const high52    = meta.fiftyTwoWeekHigh ?? 0;
  const low52     = meta.fiftyTwoWeekLow  ?? 0;

  // 2) 요약 정보 (PER, PBR, 시총, 섹터)
  const [summaryData, earningsData, newsData] = await Promise.all([
    yfGet(`https://query1.finance.yahoo.com/v10/finance/quoteSummary/${ticker}?modules=summaryDetail,defaultKeyStatistics,assetProfile,price`),
    yfGet(`https://query1.finance.yahoo.com/v10/finance/quoteSummary/${ticker}?modules=incomeStatementHistoryQuarterly,earningsHistory`),
    yfGet(`https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(company)}&newsCount=8&quotesCount=0`),
  ]);

  const sr = summaryData?.quoteSummary?.result?.[0] ?? {};
  const sd = sr.summaryDetail ?? {};
  const ks = sr.defaultKeyStatistics ?? {};
  const ap = sr.assetProfile ?? {};
  const pr = sr.price ?? {};

  const per      = +(sd.trailingPE?.raw ?? ks.trailingPE?.raw ?? 0);
  const pbr      = +(ks.priceToBook?.raw ?? 0);
  const mktCap   = pr.marketCap?.raw ?? sd.marketCap?.raw ?? 0;
  const sector   = ap.sector ?? ap.industry ?? pr.sector ?? '';
  const longName = pr.longName ?? pr.shortName ?? meta.shortName ?? ticker;

  // 3) 분기 실적
  const er = earningsData?.quoteSummary?.result?.[0] ?? {};
  const stmts: any[] = er.incomeStatementHistoryQuarterly?.incomeStatementHistory ?? [];
  const epsHist: any[] = er.earningsHistory?.history ?? [];
  const epsMap: Record<string, number> = {};
  epsHist.forEach((e: any) => { if (e.period && e.epsActual?.raw != null) epsMap[e.period] = e.epsActual.raw; });

  const quarterlyResults = stmts.slice(0, 8).map((s: any, i: number, arr: any[]) => {
    const date  = s.endDate?.fmt ?? '';
    const quarter = toQuarter(date);
    const revenue   = s.totalRevenue?.raw ?? 0;
    const opProfit  = s.operatingIncome?.raw ?? 0;
    const netIncome = s.netIncome?.raw ?? 0;
    const eps       = epsMap[date] ?? (s.basicEPS?.raw ?? 0);
    // YoY: 4분기 이전과 비교
    const prevYr = arr[i + 4];
    const revenueGrowth = (prevYr?.totalRevenue?.raw && revenue)
      ? +((revenue - prevYr.totalRevenue.raw) / Math.abs(prevYr.totalRevenue.raw) * 100).toFixed(1)
      : undefined;
    return { quarter, revenue, operatingProfit: opProfit, netIncome, eps, revenueGrowth };
  });

  // 4) 뉴스
  const rawNews: any[] = newsData?.news ?? [];
  const recentNews = rawNews.slice(0, 5).map((n: any) => ({
    date:  new Date((n.providerPublishTime ?? Date.now()/1000) * 1000).toISOString().split('T')[0],
    title: n.title ?? '',
    sentiment: sentimentOf(n.title ?? ''),
  }));

  // 5) 주간 예측 (기술적 분석)
  const direction: 'up'|'down'|'neutral' =
    changePct > 2 ? 'up' : changePct < -2 ? 'down' : 'neutral';
  let confidence = 50;
  if (per > 0 && per < 12) confidence += 6;
  else if (per > 35) confidence -= 5;
  if (pbr > 0 && pbr < 1.5) confidence += 4;
  confidence = Math.max(35, Math.min(72, confidence));
  const range = price * 0.045;
  const weeklyPrediction = {
    direction,
    targetLow:  Math.round(direction === 'down' ? price - range : price - range * 0.5),
    targetHigh: Math.round(direction === 'up'   ? price + range : price + range * 0.5),
    confidence,
    reasoning: direction === 'up'
      ? `최근 ${changePct.toFixed(2)}% 상승 모멘텀 유지. 단기 추세 추종 유효하나 매크로 변수 주시 필요.`
      : direction === 'down'
      ? `최근 ${Math.abs(changePct).toFixed(2)}% 하락으로 매도 압력 우세. 지지선 확인 후 반등 여부 주목.`
      : `뚜렷한 방향성 없이 횡보 중. 이번 주 경제지표 발표 결과에 따라 방향 결정될 전망.`,
  };

  return NextResponse.json({
    name: longName,
    ticker,
    exchange: ticker.endsWith('.KS') ? 'KRX' : ticker.endsWith('.KQ') ? 'KOSDAQ' : 'NYSE/NASDAQ',
    sector: sector || '정보 없음',
    currency,
    per,
    pbr,
    marketCap: fmtMarketCap(mktCap, currency),
    currentPrice:    price,
    priceChange:     change,
    priceChangePct:  changePct,
    fiftyTwoWeekHigh: high52,
    fiftyTwoWeekLow:  low52,
    quarterlyResults,
    upcomingEvents: [
      { date: '확인 필요', event: '다음 분기 실적 발표 (IR 캘린더 확인)' },
      { date: 'dart.fss.or.kr', event: '국내 주요 공시 확인 (KRX 종목)' },
    ],
    recentNews,
    weeklyPrediction,
    dataSource: 'Yahoo Finance 실시간 (캐시 없음)',
    fetchedAt: new Date().toISOString(),
  });
}
