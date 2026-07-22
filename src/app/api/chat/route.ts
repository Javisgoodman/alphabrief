import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const { messages } = await req.json();

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({
      error: 'Anthropic API 키가 설정되지 않았습니다.\nVercel 대시보드 → Settings → Environment Variables → ANTHROPIC_API_KEY 추가 후 Redeploy 해주세요.',
    }, { status: 503 });
  }

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 1024,
        system: `당신은 AlphaBrief의 AI 금융 어시스턴트입니다.
환율, 원유, 경제지표, 주식 분석에 대해 한국어로 전문적이고 간결하게 답변합니다.
구체적인 수치와 근거를 제시하며, 투자 결과의 책임은 투자자 본인에게 있음을 명심하세요.
오늘 날짜: ${new Date().toLocaleDateString('ko-KR')}`,
        messages,
      }),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error?.message ?? `API 오류 ${res.status}`);
    }

    const data = await res.json();
    const text = data.content?.find((c: any) => c.type === 'text')?.text ?? '';
    return NextResponse.json({ reply: text });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
