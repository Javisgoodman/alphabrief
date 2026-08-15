import { NextResponse } from 'next/server';
export async function GET() {
  const hasAnthropicKey = !!process.env.ANTHROPIC_API_KEY;
  const hasFinnhubKey = !!process.env.FINNHUB_API_KEY;
  return NextResponse.json({
    status: 'ok',
    features: {
      calendar:         '✅ 동작 중 (무료)',
      company_analysis_kr: '✅ 동작 중 (네이버 금융 무료)',
      company_analysis_us: hasFinnhubKey ? '✅ 동작 중 (Finnhub + SEC EDGAR)' : '⚠️ FINNHUB_API_KEY 미설정',
      macro_prediction: '✅ 동작 중 (ExchangeRate-API 무료)',
      ai_assistant:     hasAnthropicKey ? '✅ Claude AI' : '⚠️ 규칙 기반 (API 키 없음)',
    },
    anthropic_key: hasAnthropicKey ? 'SET' : 'NOT SET',
    finnhub_key: hasFinnhubKey ? 'SET' : 'NOT SET',
    timestamp: new Date().toISOString(),
  });
}
