import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';

export async function POST(req: NextRequest) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: 'Anthropic API 키가 설정되지 않았습니다. Vercel 대시보드 → Settings → Environment Variables에 ANTHROPIC_API_KEY를 추가해주세요.' }, { status: 503 });
  }
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const { messages } = await req.json();
  try {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-6', max_tokens: 1024,
      system: `당신은 AlphaBrief의 AI 금융 어시스턴트입니다. 환율, 원유, 경제지표, 주식 분석에 대해 한국어로 전문적으로 답변합니다. 오늘: ${new Date().toLocaleDateString('ko-KR')}`,
      messages,
    });
    return NextResponse.json({ reply: response.content[0].type==='text' ? response.content[0].text : '' });
  } catch(e:any) {
    return NextResponse.json({ error: e.message || '응답 생성 실패' }, { status: 500 });
  }
}
