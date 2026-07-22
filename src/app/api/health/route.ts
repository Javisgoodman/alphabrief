import { NextResponse } from 'next/server';

export async function GET() {
  // 환율 API 연결 테스트
  let ratesOk = false;
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD');
    ratesOk = res.ok;
  } catch {}

  // Yahoo Finance 연결 테스트
  let yfOk = false;
  try {
    const res = await fetch(
      'https://query1.finance.yahoo.com/v8/finance/chart/AAPL?interval=1d&range=1d',
      { headers: { 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://finance.yahoo.com/' } }
    );
    yfOk = res.ok;
  } catch {}

  return NextResponse.json({
    status: 'ok',
    apis: {
      yahoo_finance:    yfOk    ? '✅ 연결됨' : '❌ 연결 실패',
      exchange_rates:   ratesOk ? '✅ 연결됨' : '❌ 연결 실패',
      anthropic_api:    process.env.ANTHROPIC_API_KEY ? '✅ 키 설정됨' : '⚠️ 키 없음 (AI 어시스턴트 비활성)',
    },
    features: {
      calendar:         '✅ 항상 동작',
      company_analysis: yfOk ? '✅ Yahoo Finance 실시간' : '⚠️ 연결 확인 필요',
      macro_prediction: ratesOk ? '✅ 실시간 환율' : '⚠️ 폴백 데이터',
      ai_assistant:     process.env.ANTHROPIC_API_KEY ? '✅ Claude AI' : '❌ API 키 필요',
    },
    timestamp: new Date().toISOString(),
  });
}
