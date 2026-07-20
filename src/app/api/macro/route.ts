import { NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';

const FALLBACK = {
  fx: [
    { pair:'USD/KRW', current:1382, low:1365, high:1405, direction:'neutral', confidence:50, reason:'Anthropic API 키를 설정하면 실시간 AI 예측을 받을 수 있습니다.' },
    { pair:'EUR/KRW', current:1510, low:1490, high:1530, direction:'neutral', confidence:50, reason:'Anthropic API 키를 설정하면 실시간 AI 예측을 받을 수 있습니다.' },
    { pair:'JPY/KRW', current:9.20, low:9.05, high:9.35,  direction:'neutral', confidence:50, reason:'Anthropic API 키를 설정하면 실시간 AI 예측을 받을 수 있습니다.' },
    { pair:'CNY/KRW', current:190.0,low:187.0,high:193.0, direction:'neutral', confidence:50, reason:'Anthropic API 키를 설정하면 실시간 AI 예측을 받을 수 있습니다.' },
  ],
  oil: { current:73.0, low:70.0, high:77.0, direction:'neutral', confidence:50, bullFactors:['OPEC+ 감산 기조'], bearFactors:['경기침체 우려'], keyEvents:['EIA 재고 발표'] },
};

export async function GET() {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ ...FALLBACK, updatedAt: new Date().toISOString(), notice: 'API 키 미설정 — 기본값 표시 중' });
  }

  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const today = new Date().toISOString().split('T')[0];

  const prompt = `오늘 날짜는 ${today}입니다. 현재 글로벌 시장 상황을 바탕으로 이번 주 환율과 WTI 원유 가격을 예측하고, 반드시 아래 JSON만 응답하세요. 다른 텍스트 없이 JSON만 출력하세요.

{"fx":[{"pair":"USD/KRW","current":숫자,"low":숫자,"high":숫자,"direction":"up|down|neutral","confidence":숫자0-100,"reason":"2문장"},{"pair":"EUR/KRW","current":숫자,"low":숫자,"high":숫자,"direction":"up|down|neutral","confidence":숫자,"reason":"2문장"},{"pair":"JPY/KRW","current":숫자,"low":숫자,"high":숫자,"direction":"up|down|neutral","confidence":숫자,"reason":"2문장"},{"pair":"CNY/KRW","current":숫자,"low":숫자,"high":숫자,"direction":"up|down|neutral","confidence":숫자,"reason":"2문장"}],"oil":{"current":숫자WTI달러,"low":숫자,"high":숫자,"direction":"up|down|neutral","confidence":숫자,"bullFactors":["요인1","요인2","요인3","요인4"],"bearFactors":["요인1","요인2","요인3","요인4"],"keyEvents":["이벤트1","이벤트2","이벤트3"]}}`;

  try {
    const msg = await client.messages.create({
      model: 'claude-sonnet-4-6', max_tokens: 1500,
      messages: [{ role: 'user', content: prompt }],
    });
    const raw = msg.content[0].type === 'text' ? msg.content[0].text : '';
    const match = raw.replace(/```json|```/g,'').trim().match(/\{[\s\S]*\}/);
    if (!match) throw new Error('JSON not found');
    return NextResponse.json({ ...JSON.parse(match[0]), updatedAt: new Date().toISOString() });
  } catch(e) {
    console.error('Macro error:', e);
    return NextResponse.json({ ...FALLBACK, updatedAt: new Date().toISOString() });
  }
}
