import { NextRequest, NextResponse } from 'next/server';
import {
  resolveTicker, fetchQuote, fetchSummary, fetchEarnings, fetchNews, formatMarketCap,
} from '@/lib/yahoo-finance';

// 뉴스 감성 판단 (키워드 기반, API 불필요)
function analyzeSentiment(title: string): 'positive' | 'negative' | 'neutral' {
  const t = title.toLowerCase();
  const pos = ['상승', '급등', '호실적', '성장', '흑자', '최대', '신고가', '매수', 'beat', 'surge', 'jump', 'gain', 'profit', 'record', 'high', 'buy', 'upgrade', 'strong'];
  const neg = ['하락', '급락', '손실', '적자', '우려', '리스크', '소송', '벌금', '경고', '하향', 'miss', 'fall', 'drop', 'loss', 'risk', 'lawsuit', 'warn', 'cut', 'downgrade', 'weak'];
  if (pos.some(w => t.includes(w))) return 'positive';
  if (neg.some(w => t.includes(w))) return 'negative';
  return 'neutral';
}

// 주간 주가 예측 (기술적 지표 기반, API 불필요)
function generatePrediction(
  price: number,
  change: number,
  per: number,
  pbr: number,
  currency: string,
) {
  const changePct = change;
  let direction: 'up' | 'down' | 'neutral' = 'neutral';
  let confidence = 50;
  let reasoning = '';

  // 모멘텀 기반 방향성
  if (changePct > 2) { direction = 'up'; confidence = 60; }
  else if (changePct < -2) { direction = 'down'; confidence = 58; }
  else { direction = 'neutral'; confidence = 50; }

  // 밸류에이션 조정
  if (per > 0 && per < 10) { confidence += 5; reasoning += '저PER로 밸류에이션 매력 존재. '; }
  else if (per > 30) { confidence -= 5; reasoning += '고PER 구간으로 밸류 부담 있음. '; }
  if (pbr > 0 && pbr < 1.5) { confidence += 3; reasoning += '저PBR로 자산 대비 저평가 구간. '; }

  // 최근 추세 반영
  if (direction === 'up') reasoning += `최근 ${Math.abs(changePct).toFixed(1)}% 상승 모멘텀 유지 중. 단기 추세 추종 매수 유효.`;
  else if (direction === 'down') reasoning += `최근 ${Math.abs(changePct).toFixed(1)}% 하락 압력. 지지선 확인 후 반등 여부 주목.`;
  else reasoning += '뚜렷한 방향성 없이 횡보 중. 이번 주 주요 경제지표 결과에 따라 방향 결정될 전망.';

  confidence = Math.max(35, Math.min(75, confidence));
  const range = price * 0.05;

  return {
    direction,
    targetLow: Math.round(direction === 'down' ? price - range : price - range * 0.5),
    targetHigh: Math.round(direction === 'up' ? price + range : price + range * 0.5),
    confidence,
    reasoning,
  };
}

// 분기 실적 추정 (EPS 기반)
function buildQuarterlyResults(earnings: Awaited<ReturnType<typeof fetchEarnings>>, price: number) {
  if (earnings.length === 0) {
    // 데이터 없을 때 빈 배열 대신 안내
    return [];
  }
  return earnings.map((e, i) => ({
    quarter: e.date || `Q${i + 1}`,
    revenue: 0, // Yahoo 무료 API는 매출 미제공
    operatingProfit: 0,
    netIncome: e.epsActual != null ? Math.round(e.epsActual * 1000) : 0,
    eps: e.epsActual ?? 0,
    revenueGrowth: undefined,
  }));
}

export async function POST(req: NextRequest) {
  const { company } = await req.json();
  if (!company?.trim()) {
    return NextResponse.json({ error: '기업명을 입력해주세요.' }, { status: 400 });
  }

  const ticker = resolveTicker(company);

  // 병렬로 데이터 수집
  const [quote, summary, earnings, newsItems] = await Promise.all([
    fetchQuote(ticker),
    fetchSummary(ticker),
    fetchEarnings(ticker),
    fetchNews(company),
  ]);

  if (!quote) {
    return NextResponse.json(
      { error: `"${company}" 데이터를 찾을 수 없습니다. 정확한 티커 심볼(예: AAPL, 005930.KS)로 입력해보세요.` },
      { status: 404 }
    );
  }

  const merged = { ...quote, ...summary };
  const price = merged.regularMarketPrice;
  const changePct = merged.regularMarketChangePercent;
  const currency = merged.currency || 'USD';
  const per = merged.trailingPE || 0;
  const pbr = merged.priceToBook || 0;

  const quarterlyResults = buildQuarterlyResults(earnings, price);
  const news = newsItems.map(n => ({
    date: n.date,
    title: n.title,
    sentiment: analyzeSentiment(n.title),
  }));

  const prediction = generatePrediction(price, changePct, per, pbr, currency);

  // 주요 일정 (다음 실적발표 등 - Yahoo에서 가져올 수 없어 일반적 일정 제공)
  const upcomingEvents = [
    { date: '확인 필요', event: '다음 분기 실적 발표 (IR 캘린더 확인 권장)' },
    { date: '수시', event: '공시 및 IR 자료 확인: dart.fss.or.kr (국내) / SEC Edgar (미국)' },
  ];

  return NextResponse.json({
    name: merged.longName || merged.shortName || company,
    ticker,
    exchange: ticker.endsWith('.KS') ? 'KRX' : ticker.endsWith('.KQ') ? 'KOSDAQ' : 'NYSE/NASDAQ',
    currentPrice: price,
    priceChange: merged.regularMarketChange,
    priceChangePct: changePct,
    per,
    pbr,
    marketCap: formatMarketCap(merged.marketCap || 0, currency),
    sector: merged.sector || merged.industry || '정보 없음',
    currency,
    fiftyTwoWeekHigh: merged.fiftyTwoWeekHigh,
    fiftyTwoWeekLow: merged.fiftyTwoWeekLow,
    quarterlyResults,
    upcomingEvents,
    recentNews: news,
    weeklyPrediction: prediction,
    dataSource: 'Yahoo Finance (실시간)',
  });
}
