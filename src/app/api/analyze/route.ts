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
        { error: `"${company}" 종목을 찾을 수 없습니다. 정확한 기업명 또는 티커(AAPL, 005930.KS)를 입력해주세요.` },
        { status: 404 }
      );
    }

    const q = quote.value;
    const s = summary.status === 'fulfilled' ? summary.value : null;
    const earningsData = earnings.status === 'fulfilled' ? earnings.value : [];
    const newsData = newsRaw.status === 'fulfilled' ? newsRaw.value : [];

    const currency  = s?.currency || q.currency || 'USD';
    const price     = q.price;
    const per       = s?.per  ?? 0;
    const pbr       = s?.pbr  ?? 0;
    const mktCap    = s?.marketCap ?? 0;
    const name      = s?.longName || q.shortName || company;
    const sector    = s?.sector || s?.industry || '정보 없음';

    // 거래소 판별
    let exchange = q.exchange;
    if (ticker.endsWith('.KS'))  exchange = 'KRX';
    else if (ticker.endsWith('.KQ')) exchange = 'KOSDAQ';
    else if (!exchange) exchange = 'NYSE/NASDAQ';

    // 뉴스 감성 분석
    const recentNews = newsData.map((n: any) => ({
      date:      n.date,
      title:     n.title,
      sentiment: sentimentFromTitle(n.title),
    }));

    // 주가 예측
    const weeklyPrediction = predictWeekly(price, q.changePct, per, currency);

    // 분기별 YoY 성장률 계산
    const quarterlyResults = earningsData.map((q: any, i: number, arr: any[]) => {
      const prevYear = arr[i + 4];
      const revenueGrowth = prevYear && prevYear.revenue && q.revenue
        ? +((q.revenue - prevYear.revenue) / Math.abs(prevYear.revenue) * 100).toFixed(1)
        : undefined;
      return { ...q, revenueGrowth };
    });

    return NextResponse.json({
      name,
      ticker,
      exchange,
      currentPrice:    price,
      priceChange:     q.change,
      priceChangePct:  q.changePct,
      per,
      pbr,
      marketCap:       formatMarketCap(mktCap, currency),
      sector,
      currency,
      fiftyTwoWeekHigh: q.high52,
      fiftyTwoWeekLow:  q.low52,
      quarterlyResults,
      upcomingEvents: [
        { date: '공시 확인', event: '다음 분기 실적 발표 일정' },
        { date: 'dart.fss.or.kr', event: '국내 공시 시스템 (KRX 종목)' },
        { date: 'ir.company.com', event: 'IR 페이지에서 정확한 일정 확인' },
      ],
      recentNews,
      weeklyPrediction,
      dataSource: 'Yahoo Finance (실시간)',
    });
  } catch (e: any) {
    console.error('Analyze error:', e);
    return NextResponse.json({ error: `분석 실패: ${e.message}` }, { status: 500 });
  }
}
