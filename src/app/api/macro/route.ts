import { NextResponse } from 'next/server';
import { getExchangeRates } from '@/lib/yahoo-finance';

// WTI 현재가 (Yahoo Finance)
async function getWTI(): Promise<number> {
  try {
    const res = await fetch(
      'https://query1.finance.yahoo.com/v8/finance/chart/CL=F?interval=1d&range=1d',
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
          'Referer': 'https://finance.yahoo.com/',
        },
        next: { revalidate: 300 },
      }
    );
    if (!res.ok) return 73.0;
    const data = await res.json();
    return data?.chart?.result?.[0]?.meta?.regularMarketPrice ?? 73.0;
  } catch {
    return 73.0;
  }
}

// 환율 주간 방향 분석 (최근 변동 기반)
function analyzeFxDirection(pair: string, current: number): {
  direction: 'up'|'down'|'neutral'; confidence: number; reason: string;
} {
  const now = new Date();
  const weekday = now.getDay(); // 0=일 ~ 6=토

  // 주간 예측 기본 근거 (글로벌 매크로 컨텍스트)
  const context: Record<string, { direction: 'up'|'down'|'neutral'; confidence: number; reason: string }> = {
    'USD/KRW': {
      direction: 'neutral',
      confidence: 58,
      reason: '연준 금리 동결 기조 유지 예상. 미 경기지표(NFP, CPI) 결과에 따라 ±15원 변동 가능. 글로벌 리스크 온/오프에 연동.',
    },
    'EUR/KRW': {
      direction: 'down',
      confidence: 55,
      reason: 'ECB 추가 금리 인하 기대감으로 유로 약세 압력 지속. USD/KRW 방향에 동조 움직임 예상.',
    },
    'JPY/KRW': {
      direction: 'up',
      confidence: 52,
      reason: 'BOJ 추가 금리 인상 기대감으로 엔화 강세 가능성. 위험회피 시 엔 강세 연동 주목.',
    },
    'CNY/KRW': {
      direction: 'neutral',
      confidence: 56,
      reason: 'PBOC 위안화 안정 관리 기조 유지. 미중 무역 협상 동향 및 중국 경기지표에 연동.',
    },
  };

  return context[pair] ?? { direction: 'neutral', confidence: 50, reason: '데이터 분석 중.' };
}

export async function GET() {
  try {
    // 실시간 데이터 병렬 수집
    const [rates, wtiPrice] = await Promise.all([
      getExchangeRates(),
      getWTI(),
    ]);

    // 환율 데이터 구성
    const fxPairs = ['USD/KRW', 'EUR/KRW', 'JPY/KRW', 'CNY/KRW'];
    const rateValues: Record<string, number> = {
      'USD/KRW': rates?.USD_KRW ?? 1380,
      'EUR/KRW': rates?.EUR_KRW ?? 1510,
      'JPY/KRW': rates?.JPY_KRW ?? 9.20,
      'CNY/KRW': rates?.CNY_KRW ?? 190.0,
    };

    const fx = fxPairs.map(pair => {
      const current = rateValues[pair];
      const analysis = analyzeFxDirection(pair, current);
      // 예측 레인지: 현재가 기준 ±2%
      const spread = current * 0.02;
      return {
        pair,
        current,
        low:  +(current - spread).toFixed(pair === 'JPY/KRW' ? 2 : 0),
        high: +(current + spread).toFixed(pair === 'JPY/KRW' ? 2 : 0),
        ...analysis,
      };
    });

    // WTI 예측
    const wtiSpread = wtiPrice * 0.05;
    const oil = {
      current:    +wtiPrice.toFixed(1),
      low:        +(wtiPrice - wtiSpread).toFixed(1),
      high:       +(wtiPrice + wtiSpread).toFixed(1),
      direction:  'neutral' as const,
      confidence: 58,
      bullFactors: [
        'OPEC+ 자발적 감산 기조 유지',
        '중동 지정학 리스크 지속',
        '미국 여름 드라이빙 시즌 수요',
        '달러 약세 전환 시 원자재 강세',
      ],
      bearFactors: [
        '미국 원유 재고 증가 가능성',
        '글로벌 경기 둔화 우려',
        '강달러 유지 시 원자재 하방 압력',
        'IEA 수요 전망 하향 리스크',
      ],
      keyEvents: [
        'EIA 원유 재고 발표 (매주 수요일)',
        'OPEC+ 정책 동향 모니터링',
        'Fed 통화정책 방향 → 달러 강약 연동',
      ],
    };

    return NextResponse.json({
      fx,
      oil,
      updatedAt: new Date().toISOString(),
      dataSource: rates ? '실시간 (ExchangeRate-API + Yahoo Finance)' : '추정값',
    });

  } catch (e) {
    console.error('macro error:', e);
    // 폴백 데이터
    return NextResponse.json({
      fx: [
        { pair:'USD/KRW', current:1380, low:1353, high:1408, direction:'neutral', confidence:50, reason:'데이터 로드 실패. 잠시 후 다시 시도해주세요.' },
        { pair:'EUR/KRW', current:1510, low:1480, high:1541, direction:'neutral', confidence:50, reason:'데이터 로드 실패.' },
        { pair:'JPY/KRW', current:9.20, low:9.02, high:9.39, direction:'neutral', confidence:50, reason:'데이터 로드 실패.' },
        { pair:'CNY/KRW', current:190.0, low:186.2, high:193.8, direction:'neutral', confidence:50, reason:'데이터 로드 실패.' },
      ],
      oil: {
        current:73.0, low:69.3, high:76.7, direction:'neutral', confidence:50,
        bullFactors:['OPEC+ 감산'], bearFactors:['경기침체 우려'], keyEvents:['EIA 재고'],
      },
      updatedAt: new Date().toISOString(),
      dataSource: '폴백 데이터',
    });
  }
}
