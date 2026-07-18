import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function POST(req: NextRequest) {
  const { company } = await req.json();
  if (!company) return NextResponse.json({ error: 'company required' }, { status: 400 });

  const today = new Date().toISOString().split('T')[0];

  const prompt = `오늘 날짜는 ${today}입니다.
당신은 전문 금융 애널리스트입니다. "${company}"에 대해 분석하고 반드시 아래 JSON 형식만으로 응답하세요. 마크다운 코드블록이나 다른 텍스트는 절대 포함하지 마세요.

{
  "name": "회사 정식 명칭",
  "ticker": "티커 심볼",
  "exchange": "상장 거래소 (KRX/NYSE/NASDAQ 등)",
  "currentPrice": 숫자(원 또는 달러),
  "priceChange": 숫자(전일 대비 변동),
  "priceChangePct": 숫자(퍼센트),
  "per": 숫자(소수점 1자리),
  "pbr": 숫자(소수점 2자리),
  "marketCap": "시가총액 문자열 (예: 400조원, $2.8T)",
  "sector": "업종",
  "quarterlyResults": [
    {"quarter": "2025Q1", "revenue": 숫자(억원 또는 백만달러), "operatingProfit": 숫자, "netIncome": 숫자, "eps": 숫자, "revenueGrowth": 숫자(YoY%)},
    ... 총 8개 분기, 최신순
  ],
  "upcomingEvents": [
    {"date": "YYYY-MM-DD", "event": "일정명"},
    ... 3~5개
  ],
  "recentNews": [
    {"date": "YYYY-MM-DD", "title": "뉴스 제목 (한국어)", "sentiment": "positive 또는 negative 또는 neutral"},
    ... 5개
  ],
  "weeklyPrediction": {
    "direction": "up 또는 down 또는 neutral",
    "targetLow": 숫자,
    "targetHigh": 숫자,
    "confidence": 숫자(0~100 정수),
    "reasoning": "이번 주 주가 예측 근거를 2~3문장으로 설명"
  }
}

실제 데이터 기반으로 최대한 정확하게 작성하세요. 8개 분기는 가장 최근 분기부터 역순으로 정렬하세요.`;

  try {
    const message = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2500,
      messages: [{ role: 'user', content: prompt }],
    });

    const raw = message.content[0].type === 'text' ? message.content[0].text : '';
    const cleaned = raw.replace(/```json|```/g, '').trim();
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('No JSON in response');
    const data = JSON.parse(jsonMatch[0]);
    return NextResponse.json(data);
  } catch (e) {
    console.error('Analyze error:', e);
    return NextResponse.json({ error: '분석에 실패했습니다. 다시 시도해주세요.' }, { status: 500 });
  }
}
