import { NextRequest, NextResponse } from 'next/server';
import {
  resolveTicker,
  getKRStock, getKRQuarterly, getKRNews,
  getUSStock, getUSQuarterly, getUSNews,
  sentimentOf, predictWeekly,
} from '@/lib/naver-scraper';

export async function POST(req: NextRequest) {
  const { company } = await req.json();
  if (!company?.trim()) return NextResponse.json({ error: '기업명을 입력해주세요.' }, { status: 400 });

  const { code, isKR } = await resolveTicker(company);

  try {
    if (isKR) {
      // ── 한국 주식: 네이버 금융 ──
      const [basic, quarterly, news] = await Promise.all([
        getKRStock(code),
        getKRQuarterly(code),
        getKRNews(code),
      ]);

      if (!basic.price) {
        return NextResponse.json({
          error: `"${company}" 종목을 찾을 수 없습니다.\n한국 주식: 종목명(삼성전자, 현대차) 또는 6자리 코드(005930)\n미국 주식: 영문 티커(AAPL, NVDA, TSLA)`,
        }, { status: 404 });
      }

      const prediction = predictWeekly(basic.price, basic.changePct, basic.per, 'KRW');

      return NextResponse.json({
        name:            basic.name || company,
        ticker:          code,
        exchange:        'KRX',
        sector:          '국내 주식',
        currency:        'KRW',
        per:             basic.per,
        pbr:             basic.pbr,
        marketCap:       basic.marketCap,
        currentPrice:    basic.price,
        priceChange:     basic.change,
        priceChangePct:  basic.changePct,
        fiftyTwoWeekHigh: 0,
        fiftyTwoWeekLow:  0,
        quarterlyResults: quarterly,
        upcomingEvents: [
          { date: '공시 확인', event: '실적 발표 일정 → dart.fss.or.kr' },
          { date: '네이버 금융', event: `https://finance.naver.com/item/main.nhn?code=${code}` },
        ],
        recentNews:      news,
        weeklyPrediction: prediction,
        dataSource:      '네이버 금융 (실시간)',
        fetchedAt:       new Date().toISOString(),
      });

    } else {
      // ── 미국 주식: Yahoo Finance ──
      const [basic, quarterly, news] = await Promise.all([
        getUSStock(code),
        getUSQuarterly(code),
        getUSNews(code, company),
      ]);

      if (!basic) {
        return NextResponse.json({
          error: `"${company}" 종목을 찾을 수 없습니다.\n미국 주식은 정확한 티커로 입력해주세요. (AAPL, NVDA, TSLA, MSFT)`,
        }, { status: 404 });
      }

      const prediction = predictWeekly(basic.price, basic.changePct, basic.per, 'USD');

      return NextResponse.json({
        name:            basic.name,
        ticker:          code,
        exchange:        'NASDAQ/NYSE',
        sector:          basic.sector || '미국 주식',
        currency:        'USD',
        per:             basic.per,
        pbr:             basic.pbr,
        marketCap:       basic.marketCap,
        currentPrice:    basic.price,
        priceChange:     basic.change,
        priceChangePct:  basic.changePct,
        fiftyTwoWeekHigh: basic.high52,
        fiftyTwoWeekLow:  basic.low52,
        quarterlyResults: quarterly,
        upcomingEvents: [
          { date: '확인 필요', event: '실적 발표 일정 → finance.yahoo.com' },
        ],
        recentNews:      news,
        weeklyPrediction: prediction,
        dataSource:      'Yahoo Finance (실시간)',
        fetchedAt:       new Date().toISOString(),
      });
    }
  } catch (e: any) {
    console.error('analyze error:', e);
    return NextResponse.json({ error: `분석 중 오류: ${e.message}` }, { status: 500 });
  }
}
