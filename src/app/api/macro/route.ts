import { NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function GET() {
  const today = new Date().toISOString().split('T')[0];

  const prompt = `오늘 날짜는 ${today}입니다. 현재 시장 상황을 바탕으로 이번 주 환율과 원유 가격을 예측하고, 반드시 아래 JSON 형식만으로 응답하세요. 마크다운이나 다른 텍스트는 절대 포함하지 마세요.

{
  "fx": [
    {
      "pair": "USD/KRW",
      "current": 숫자(현재 환율),
      "low": 숫자(이번주 예상 하단),
      "high": 숫자(이번주 예상 상단),
      "direction": "up 또는 down 또는 neutral",
      "confidence": 숫자(0~100),
      "reason": "예측 근거 2문장"
    },
    {
      "pair": "EUR/KRW",
      "current": 숫자,
      "low": 숫자,
      "high": 숫자,
      "direction": "up 또는 down 또는 neutral",
      "confidence": 숫자,
      "reason": "예측 근거 2문장"
    },
    {
      "pair": "JPY/KRW",
      "current": 숫자,
      "low": 숫자,
      "high": 숫자,
      "direction": "up 또는 down 또는 neutral",
      "confidence": 숫자,
      "reason": "예측 근거 2문장"
    },
    {
      "pair": "CNY/KRW",
      "current": 숫자,
      "low": 숫자,
      "high": 숫자,
      "direction": "up 또는 down 또는 neutral",
      "confidence": 숫자,
      "reason": "예측 근거 2문장"
    }
  ],
  "oil": {
    "current": 숫자(WTI 현재가 달러),
    "low": 숫자(이번주 예상 하단),
    "high": 숫자(이번주 예상 상단),
    "direction": "up 또는 down 또는 neutral",
    "confidence": 숫자(0~100),
    "bullFactors": ["상방요인1", "상방요인2", "상방요인3", "상방요인4"],
    "bearFactors": ["하방요인1", "하방요인2", "하방요인3", "하방요인4"],
    "keyEvents": ["핵심이벤트1", "핵심이벤트2", "핵심이벤트3"]
  }
}

최신 시장 데이터와 경제 상황을 반영하여 최대한 정확하게 작성하세요.`;

  try {
    const message = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 1500,
      messages: [{ role: 'user', content: prompt }],
    });

    const raw = message.content[0].type === 'text' ? message.content[0].text : '';
    const cleaned = raw.replace(/```json|```/g, '').trim();
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('No JSON in response');
    const data = JSON.parse(jsonMatch[0]);

    return NextResponse.json({
      ...data,
      updatedAt: new Date().toISOString(),
    });
  } catch (e) {
    console.error('Macro API error:', e);
    // 폴백: API 실패 시 기본값 반환
    return NextResponse.json({
      fx: [
        { pair: 'USD/KRW', current: 1380, low: 1360, high: 1400, direction: 'neutral', confidence: 50, reason: '데이터를 불러오는 중입니다. 잠시 후 다시 시도해주세요.' },
        { pair: 'EUR/KRW', current: 1510, low: 1490, high: 1530, direction: 'neutral', confidence: 50, reason: '데이터를 불러오는 중입니다.' },
        { pair: 'JPY/KRW', current: 9.20, low: 9.05, high: 9.35, direction: 'neutral', confidence: 50, reason: '데이터를 불러오는 중입니다.' },
        { pair: 'CNY/KRW', current: 190.0, low: 187.0, high: 193.0, direction: 'neutral', confidence: 50, reason: '데이터를 불러오는 중입니다.' },
      ],
      oil: {
        current: 73.0, low: 70.0, high: 77.0, direction: 'neutral', confidence: 50,
        bullFactors: ['데이터 로드 중'], bearFactors: ['데이터 로드 중'],
        keyEvents: ['데이터 로드 중'],
      },
      updatedAt: new Date().toISOString(),
    });
  }
}
