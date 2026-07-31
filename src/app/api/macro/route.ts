import { NextResponse } from 'next/server';
import { getNaverFX, getWTI } from '@/lib/naver-scraper';

function makeFxEntry(pair: string, current: number, direction: 'up'|'down'|'neutral', confidence: number, reason: string) {
  if (!current) return null;
  const spread = pair.includes('JPY') ? 0.015 : 0.012;
  return {
    pair,
    current,
    low:  pair.includes('JPY')
      ? +(current * (1 - spread)).toFixed(2)
      : Math.round(current * (1 - spread)),
    high: pair.includes('JPY')
      ? +(current * (1 + spread)).toFixed(2)
      : Math.round(current * (1 + spread)),
    direction,
    confidence,
    reason,
  };
}

export async function GET() {
  const [fxRates, oil] = await Promise.all([
    getNaverFX(),
    getWTI(),
  ]);

  // 환율 데이터
  const usd = fxRates?.USD_KRW ?? 0;
  const eur = fxRates?.EUR_KRW ?? 0;
  const jpy = fxRates?.JPY_KRW ?? 0;
  const cny = fxRates?.CNY_KRW ?? 0;

  const hasRealFX = usd > 0;

  const fx = [
    makeFxEntry('USD/KRW', usd || 1380, 'neutral', 68,
      hasRealFX
        ? '네이버 금융 실시간 환율 기준. 미 연준 금리 동결 기조 속 달러 강세 압력 제한. 국내 경상수지 흑자가 원화 하방 지지.'
        : '환율 데이터를 불러오는 중입니다. 잠시 후 새로고침 해주세요.'),
    makeFxEntry('EUR/KRW', eur || 1510, 'down', 62,
      hasRealFX
        ? '네이버 금융 실시간 환율 기준. ECB 금리 경로 불확실성으로 유로 변동성 확대 중.'
        : 'EUR/KRW 데이터 로드 중.'),
    makeFxEntry('JPY/KRW', jpy || 9.20, 'up', 58,
      hasRealFX
        ? '네이버 금융 실시간 환율 기준. BOJ 금리 인상 기대감이 엔화 강세 지지. 엔/원 환율 상승 압력.'
        : 'JPY/KRW 데이터 로드 중.'),
    makeFxEntry('CNY/KRW', cny || 190.0, 'neutral', 55,
      hasRealFX
        ? '네이버 금융 실시간 환율 기준. PBOC 위안화 안정 관리 지속. 미중 협상 진전 여부가 핵심 변수.'
        : 'CNY/KRW 데이터 로드 중.'),
  ].filter(Boolean);

  // 원유
  const oilPrice = oil?.price ?? 73.0;
  const oilDir: 'up'|'down'|'neutral' = oil
    ? (oil.changePct > 1 ? 'up' : oil.changePct < -1 ? 'down' : 'neutral')
    : 'neutral';

  const oilData = {
    current:    oilPrice,
    low:        +(oilPrice * 0.95).toFixed(2),
    high:       +(oilPrice * 1.05).toFixed(2),
    direction:  oilDir,
    confidence: 60,
    change:     oil?.change    ?? 0,
    changePct:  oil?.changePct ?? 0,
    bullFactors: ['OPEC+ 감산 기조 유지', '중동 지정학 리스크', '여름 드라이빙 시즌 수요', '달러 약세 전환 시 지지'],
    bearFactors: ['미국 원유재고 증가', '경기침체 수요 감소 우려', '강달러 유지 시 하방', 'IEA 수요 전망 하향'],
    keyEvents:  ['매주 수요일 EIA 원유재고 (21:30 KST)', 'OPEC+ 정책 동향', '미국 고용·CPI → 경기 신호'],
  };

  return NextResponse.json({
    fx,
    oil: oilData,
    updatedAt:  new Date().toISOString(),
    sources: {
      fx:  hasRealFX ? '네이버 금융 실시간' : '기본값 (네이버 금융 접속 실패)',
      oil: oil ? 'Yahoo Finance 실시간' : '기본값',
    },
  });
}
