import { NextResponse } from 'next/server';
import { getExchangeRates } from '@/lib/yahoo-finance';

// WTI 원유 가격 - Yahoo Finance에서 가져오기
async function getOilPrice() {
  try {
    const res = await fetch(
      'https://query1.finance.yahoo.com/v8/finance/chart/CL=F?interval=1d&range=5d',
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'application/json',
          'Referer': 'https://finance.yahoo.com/',
        },
        next: { revalidate: 900 },
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const meta = data?.chart?.result?.[0]?.meta;
    if (!meta) return null;
    const price   = meta.regularMarketPrice ?? 0;
    const prev    = meta.previousClose ?? price;
    const change  = +(price - prev).toFixed(2);
    const changePct = prev ? +((change / prev) * 100).toFixed(2) : 0;
    return { price, change, changePct };
  } catch {
    return null;
  }
}

export async function GET() {
  const [rates, oil] = await Promise.allSettled([
    getExchangeRates(),
    getOilPrice(),
  ]);

  const r = rates.status === 'fulfilled' ? rates.value : null;
  const o = oil.status === 'fulfilled' ? oil.value : null;

  // 환율 예측 (실제 환율 기준 ±1.5% 레인지)
  const makeFx = (pair: string, current: number, dir: 'up'|'down'|'neutral', confidence: number, reason: string) => ({
    pair, current,
    low:  +(current * 0.985).toFixed(current < 20 ? 2 : 0),
    high: +(current * 1.015).toFixed(current < 20 ? 2 : 0),
    direction: dir, confidence, reason,
  });

  const usdKrw = r?.USD_KRW || 1380;
  const eurKrw = r?.EUR_KRW || 1510;
  const jpyKrw = r?.JPY_KRW || 9.20;
  const cnyKrw = r?.CNY_KRW || 190.0;

  const fx = [
    makeFx('USD/KRW', usdKrw, 'neutral', 65,
      '미 연준 금리 동결 기조 속 달러 강세 압력 제한적. 국내 경상수지 흑자 기조가 원화 하방을 지지하며 좁은 레인지 예상.'),
    makeFx('EUR/KRW', eurKrw, 'neutral', 60,
      'ECB 금리 경로 불확실성으로 유로화 변동성 확대. 유럽 경기 둔화 우려가 유로 약세 요인으로 작용 중.'),
    makeFx('JPY/KRW', jpyKrw, 'up', 58,
      'BOJ 금리 인상 기대감이 엔화 강세를 지지. 미일 금리차 축소 시 엔/원 환율 상승 압력 가능.'),
    makeFx('CNY/KRW', cnyKrw, 'neutral', 55,
      'PBOC 위안화 안정 관리 정책 지속. 미중 무역 협상 진전 여부가 방향성 결정의 핵심 변수.'),
  ];

  // WTI 원유
  const oilPrice = o?.price || 73.0;
  const oilDir: 'up'|'down'|'neutral' = o
    ? (o.changePct > 1 ? 'up' : o.changePct < -1 ? 'down' : 'neutral')
    : 'neutral';

  const oilData = {
    current:     +oilPrice.toFixed(2),
    low:         +(oilPrice * 0.95).toFixed(2),
    high:        +(oilPrice * 1.05).toFixed(2),
    direction:   oilDir,
    confidence:  62,
    bullFactors: [
      'OPEC+ 자발적 감산 기조 유지',
      '중동 지정학 리스크 지속',
      '미국 여름 드라이빙 시즌 수요 증가',
      '달러 약세 전환 시 원자재 상승 지지',
    ],
    bearFactors: [
      '미국 원유 재고 예상 대비 증가 가능성',
      '경기침체 우려에 따른 수요 감소 우려',
      '강달러 압력 시 원유 하방 요인',
      'IEA 글로벌 수요 전망 하향 조정 리스크',
    ],
    keyEvents: [
      '매주 수요일 EIA 원유재고 발표 (21:30 KST)',
      'OPEC+ 정책 회의 동향 모니터링',
      '미국 월간 고용·CPI 결과 → 경기 신호',
    ],
  };

  return NextResponse.json({
    fx,
    oil: oilData,
    updatedAt:  new Date().toISOString(),
    dataSource: r ? 'ExchangeRate-API (실시간)' : '기본값 (API 오류)',
    oilSource:  o ? 'Yahoo Finance (실시간)' : '기본값',
  });
}
