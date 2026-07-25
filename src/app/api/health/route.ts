import { NextResponse } from 'next/server';
export async function GET() {
  const hasKey = !!process.env.ANTHROPIC_API_KEY;
  return NextResponse.json({
    status: 'ok',
    features: {
      calendar:         '✅ 동작 중 (무료)',
      company_analysis: '✅ 동작 중 (Yahoo Finance 무료)',
      macro_prediction: '✅ 동작 중 (ExchangeRate-API 무료)',
      ai_assistant:     hasKey ? '✅ Claude AI' : '⚠️ 규칙 기반 (API 키 없음)',
    },
    anthropic_key: hasKey ? 'SET' : 'NOT SET',
    timestamp: new Date().toISOString(),
  });
}
