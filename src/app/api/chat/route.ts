import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function POST(req: NextRequest) {
  const { messages } = await req.json();

  try {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1024,
      system: `당신은 AlphaBrief의 AI 금융 어시스턴트입니다. 
경제 캘린더, 환율, 원유 가격, 주식 분석에 대해 전문적이고 간결하게 답변합니다.
한국어로 답변하며, 구체적인 수치와 근거를 제시합니다.
마크다운 형식을 자연스럽게 사용하되 과도한 헤더는 자제합니다.
투자 결정의 최종 책임은 사용자에게 있음을 항상 명심하세요.
오늘 날짜: ${new Date().toLocaleDateString('ko-KR')}`,
      messages,
    });

    const text = response.content[0].type === 'text' ? response.content[0].text : '';
    return NextResponse.json({ reply: text });
  } catch (e) {
    console.error('Chat error:', e);
    return NextResponse.json({ error: '응답 생성에 실패했습니다.' }, { status: 500 });
  }
}
