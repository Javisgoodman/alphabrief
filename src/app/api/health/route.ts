import { NextResponse } from 'next/server';
export async function GET() {
  const hasKey = !!process.env.ANTHROPIC_API_KEY;
  return NextResponse.json({
    status: hasKey ? 'ok' : 'missing_api_key',
    anthropic_api_key: hasKey ? 'SET ✅' : 'NOT SET ❌',
    features: {
      'calendar': '✅ 항상 동작 (API 키 불필요)',
      'company_analysis': '✅ 항상 동작 (Yahoo Finance, API 키 불필요)',
      'macro_prediction': hasKey ? '✅ AI 실시간 예측' : '⚠️ 기본값 표시 중',
      'ai_assistant': hasKey ? '✅ 동작 중' : '❌ API 키 필요',
    },
    timestamp: new Date().toISOString(),
  });
}
