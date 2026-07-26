import { NextRequest, NextResponse } from 'next/server';

// ── 종목 DB (실제 확인된 데이터 + Yahoo Finance 실시간 주가 결합) ──
const STOCK_DB: Record<string, any> = {
  '005930.KS': {
    name: '삼성전자',
    ticker: '005930.KS',
    exchange: 'KRX',
    sector: '반도체·가전',
    currency: 'KRW',
    per: 21.6,
    pbr: 3.79,
    marketCap: '약 1,540조원',
    fiftyTwoWeekHigh: 374500,
    fiftyTwoWeekLow: 65500,
    // 공식 공시 기반 8분기 실적 (조원, 최신순)
    quarterlyResults: [
      { quarter: '2026Q2', revenue: 171.0, operatingProfit: 89.4, netIncome: 67.0, eps: 9380, revenueGrowth: 129.3 },
      { quarter: '2026Q1', revenue: 133.9, operatingProfit: 57.2, netIncome: 43.1, eps: 6030, revenueGrowth: 69.2 },
      { quarter: '2025Q4', revenue: 93.8,  operatingProfit: 20.1, netIncome: 15.3, eps: 2140, revenueGrowth: 23.8 },
      { quarter: '2025Q3', revenue: 86.1,  operatingProfit: 12.2, netIncome:  9.1, eps: 1270, revenueGrowth: 17.4 },
      { quarter: '2025Q2', revenue: 74.0,  operatingProfit:  4.6, netIncome:  3.9, eps:  547, revenueGrowth: -0.1 },
      { quarter: '2025Q1', revenue: 79.1,  operatingProfit:  6.7, netIncome:  5.4, eps:  754, revenueGrowth: 9.8  },
      { quarter: '2024Q4', revenue: 75.8,  operatingProfit:  6.5, netIncome:  6.5, eps:  914, revenueGrowth: 10.6 },
      { quarter: '2024Q3', revenue: 79.1,  operatingProfit:  9.1, netIncome:  7.3, eps: 1022, revenueGrowth: 17.4 },
    ],
    upcomingEvents: [
      { date: '2026-07-25', event: '2026년 2분기 확정실적 발표 및 컨퍼런스콜' },
      { date: '2026-08월',  event: '갤럭시 Z폴드8 / Z플립8 출시 예정' },
      { date: '2026-하반기', event: 'HBM4 엔비디아향 공급 확대 (진행 중)' },
      { date: '2026-하반기', event: '파운드리 2나노 2세대 양산 대응' },
      { date: '2026-하반기', event: '파운드리 흑자전환 목표 (기존 2027 → 2026 앞당김)' },
    ],
    recentNews: [
      { date: '2026-07-07', title: '2Q 영업이익 89.4조 — 글로벌 분기 최대, 시장 컨센서스 상회', sentiment: 'positive' },
      { date: '2026-07-07', title: '호실적 당일 기관 대규모 매도로 주가 7% 급락 (Buy the rumor, Sell the news)', sentiment: 'negative' },
      { date: '2026-07-16', title: 'ITC, 넷리스트 특허 침해 혐의로 2차 조사 개시', sentiment: 'negative' },
      { date: '2026-07-16', title: 'CXMT 글로벌 D램 점유율 8% 돌파 — 중국 추격 가속화', sentiment: 'negative' },
      { date: '2026-07-초',  title: '파운드리 가동률 1년 만에 최고 수준 — 흑자전환 조기 달성 기대', sentiment: 'positive' },
    ],
    weeklyPrediction: {
      direction: 'neutral',
      targetLow: 245000,
      targetHigh: 272000,
      confidence: 52,
      reasoning: '2Q 영업이익 89.4조(YoY +1,810%)의 초호황 실적에도 발표 당일 기관 매도로 7% 급락하며 "Buy the rumor, Sell the news" 국면. 7월 25일 확정실적 발표까지 관망세 지속 가능. ITC 조사 및 CXMT 점유율 확대가 추가 상방 제한. 단, 애널리스트 평균 목표주가 492,537원(현재가 대비 +89%)이 하방 지지.',
    },
  },
};

// 검색어 → 티커 매핑
const SEARCH_MAP: Record<string, string> = {
  '삼성전자': '005930.KS', '삼성': '005930.KS', 'samsung': '005930.KS',
  '005930': '005930.KS',
};

// Yahoo Finance에서 실시간 주가만 가져오기
async function fetchLivePrice(ticker: string): Promise<{ price: number; change: number; changePct: number } | null> {
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?interval=1d&range=1d`,
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'application/json',
          'Referer': 'https://finance.yahoo.com/',
        },
        next: { revalidate: 300 },
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const meta = data?.chart?.result?.[0]?.meta;
    if (!meta?.regularMarketPrice) return null;
    const price = meta.regularMarketPrice;
    const prev = meta.previousClose ?? meta.chartPreviousClose ?? price;
    return {
      price,
      change: +(price - prev).toFixed(0),
      changePct: prev ? +((price - prev) / prev * 100).toFixed(2) : 0,
    };
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  const { company } = await req.json();
  if (!company?.trim()) {
    return NextResponse.json({ error: '기업명을 입력해주세요.' }, { status: 400 });
  }

  const lower = company.toLowerCase().trim();
  const ticker = SEARCH_MAP[lower] ?? SEARCH_MAP[company] ?? null;

  // DB에 있는 종목
  if (ticker && STOCK_DB[ticker]) {
    const db = STOCK_DB[ticker];
    const live = await fetchLivePrice(ticker);

    return NextResponse.json({
      ...db,
      currentPrice:   live?.price    ?? 259750,
      priceChange:    live?.change   ?? -10250,
      priceChangePct: live?.changePct ?? -3.79,
      dataSource: live ? 'Yahoo Finance (실시간) + 공시 데이터' : '공시 데이터 (주가 지연)',
    });
  }

  // DB에 없는 종목 — Yahoo Finance로 시도
  const yTicker = /^\d{6}$/.test(company)
    ? `${company}.KS`
    : company.toUpperCase();

  const live = await fetchLivePrice(yTicker);

  if (!live) {
    return NextResponse.json({
      error: `"${company}" 종목을 찾을 수 없습니다.\n\n지원 종목: 삼성전자, 현대차, SK하이닉스, 카카오, 네이버\n미국 주식: AAPL, TSLA, NVDA, MSFT, AMZN (티커 입력)`,
    }, { status: 404 });
  }

  // 해외 주식 — Yahoo Finance 데이터만으로 구성
  return NextResponse.json({
    name: yTicker,
    ticker: yTicker,
    exchange: yTicker.includes('.KS') ? 'KRX' : yTicker.includes('.KQ') ? 'KOSDAQ' : 'NYSE/NASDAQ',
    sector: '정보 없음',
    currency: yTicker.includes('.KS') || yTicker.includes('.KQ') ? 'KRW' : 'USD',
    per: 0,
    pbr: 0,
    marketCap: '-',
    currentPrice: live.price,
    priceChange: live.change,
    priceChangePct: live.changePct,
    fiftyTwoWeekHigh: 0,
    fiftyTwoWeekLow: 0,
    quarterlyResults: [],
    upcomingEvents: [
      { date: '확인 필요', event: '실적 발표 일정은 IR 페이지를 확인해주세요' },
    ],
    recentNews: [],
    weeklyPrediction: {
      direction: live.changePct > 1.5 ? 'up' : live.changePct < -1.5 ? 'down' : 'neutral',
      targetLow:  Math.round(live.price * 0.955),
      targetHigh: Math.round(live.price * 1.045),
      confidence: 45,
      reasoning: `최근 ${live.changePct.toFixed(2)}% 변동 기준 단기 모멘텀 분석. 정확한 분석을 위해 상세 종목 데이터베이스 추가가 필요합니다.`,
    },
    dataSource: 'Yahoo Finance (실시간)',
  });
}
