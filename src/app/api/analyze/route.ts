import { NextRequest, NextResponse } from 'next/server';
import {
  resolveTicker, getQuote, getSummary, getEarnings, getNews,
  formatMarketCap, sentimentFromTitle, predictWeekly,
} from '@/lib/yahoo-finance';

export async function POST(req: NextRequest) {
  const { company } = await req.json();
  if (!company?.trim()) return NextResponse.json({ error: '기업명을 입력해주세요.' }, { status: 400 });

  const ticker = resolveTicker(company);

  try {
    // 병렬 요청
    const [quote, summary, earnings, newsRaw] = await Promise.allSettled([
      getQuote(ticker),
      getSummary(ticker),
      getEarnings(ticker),
      getNews(ticker, company),
    ]);

    if (quote.status === 'rejected') {
      return NextResponse.json(
        { error: `"${company}" 데이터를 찾을 수 없습니다. 정확한 종목명 또는 티커(AAPL, 005930)를 입력해주세요.` },
        { status: 404 }
      );
    }

    const q  = quote.value;
    const sm = summary.status === 'fulfilled' ? summary.value : null;
    const eq = earnings.status === 'fulfilled' ? earnings.value : [];
    const nw = newsRaw.status === 'fulfilled'  ? newsRaw.value  : [];

    const currency = sm?.currency || q.currency || 'USD';
    const per      = sm?.per ?? 0;
    const pbr      = sm?.pbr ?? 0;
    const mktCap   = formatMarketCap(sm?.marketCap ?? 0, currency);
    const longName  = sm?.longName || q.shortName || company;
    const sector    = sm?.sector   || sm?.industry || '정보 없음';

    // 뉴스 감성 분석
    const recentNews = nw.map((n: { date: string; title: string; url: string }) => ({
      date:      n.date,
      title:     n.title,
      sentiment: sentimentFromTitle(n.title),
    }));

    // 8분기 실적 (YoY 성장률 계산)
    const quarterlyResults = eq.map((e, i) => {
      const prev = eq[i + 4]; // 4분기 전 = 1년 전 동기
      const revenueGrowth =
        prev && prev.revenue && e.revenue
          ? +((e.revenue - prev.revenue) / Math.abs(prev.revenue) * 100).toFixed(1)
          : undefined;
      return { ...e, revenueGrowth };
    });

    // 주요 일정 (고정 안내)
    const upcomingEvents = [
      { date: '분기별', event: '실적 발표 — 정확한 날짜는 IR 홈페이지 확인' },
      { date: '수시',   event: '주주총회 / 배당 공시 (사업보고서 확인)' },
      { date: '확인필요', event: `DART 공시: https://dart.fss.or.kr (국내) | SEC Edgar (미국)` },
    ];

    // 주가 예측
    const prediction = predictWeekly(q.price, q.changePct, per, currency);

    return NextResponse.json({
      name:           longName,
      ticker,
      exchange:       ticker.endsWith('.KS') ? 'KRX' : ticker.endsWith('.KQ') ? 'KOSDAQ' : 'NYSE/NASDAQ',
      currentPrice:   q.price,
      priceChange:    q.change,
      priceChangePct: q.changePct,
      per,
      pbr,
      marketCap:      mktCap,
      sector,
      currency,
      fiftyTwoWeekHigh: q.high52,
      fiftyTwoWeekLow:  q.low52,
      quarterlyResults,
      upcomingEvents,
      recentNews,
      weeklyPrediction: prediction,
      dataSource: 'Yahoo Finance (실시간, 무료)',
    });

  } catch (e: any) {
    console.error('analyze error:', e);
    return NextResponse.json({ error: `분석 실패: ${e.message}` }, { status: 500 });
  }
}
