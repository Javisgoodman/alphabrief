import { NextRequest, NextResponse } from 'next/server';

// Anthropic API 없이 동작하는 규칙기반 금융 어시스턴트
const KNOWLEDGE: Record<string, string> = {
  'nfp': '비농업 고용(NFP)이 예상보다 강하게 나오면 ① 달러 강세 ② 국채 금리 상승 ③ 주식 혼조(경기 호조 vs 금리 부담) 반응이 나타납니다. 반대로 예상보다 약하면 달러 약세, 금리 하락, 주식 상승 경향이 있습니다.',
  '비농업': '비농업 고용(NFP)이 예상보다 강하게 나오면 ① 달러 강세 ② 국채 금리 상승 ③ 주식 혼조 반응이 나타납니다.',
  'fomc': 'FOMC 금리결정이 한국 주식에 미치는 영향: ① 금리 인상 → 달러 강세 → 외국인 자금 유출 → 코스피 하락 압력 ② 금리 인하 → 달러 약세 → 외국인 자금 유입 → 코스피 상승 가능. 다만 실제 반응은 시장 기대치와의 차이(서프라이즈)가 더 중요합니다.',
  '환율': '환율 전망은 /환율 탭에서 실시간으로 확인하세요. 일반적으로 달러 강세 시 원화 약세(환율 상승), 달러 약세 시 원화 강세(환율 하락)입니다.',
  'usd': 'USD/KRW 환율은 환율/원유 탭에서 실시간으로 확인할 수 있습니다. 주요 변수: FOMC 금리 결정, 미국 고용/물가 지표, 한국 경상수지입니다.',
  '원유': 'WTI 원유 가격 주요 변수: ① OPEC+ 감산 정책 ② 미국 셰일오일 생산량 ③ 중국 수요 ④ 중동 지정학 리스크 ⑤ 달러 강약. 환율/원유 탭에서 실시간 예측을 확인하세요.',
  'wti': 'WTI 원유 가격은 환율/원유 탭에서 실시간으로 확인할 수 있습니다.',
  'cpi': '미국 CPI(소비자물가지수)가 예상보다 높으면 연준의 금리 인하 기대 약화 → 달러 강세 → 신흥국 자본 유출 경향. 낮으면 그 반대입니다.',
  '물가': 'CPI나 PCE 등 물가지수가 높으면 중앙은행의 긴축 강화 → 금리 상승 → 주식 할인율 상승 → 주가 하락 압력. 물가 안정 시 금리 인하 기대 → 주가 지지.',
  '금리': '금리 인상 시: 채권 수익률 상승, 주식 하락 압력, 부동산 위축. 금리 인하 시: 주식·부동산 상승 압력, 채권 가격 상승.',
  'per': 'PER(주가수익비율) = 주가 ÷ EPS. PER이 낮을수록 저평가 가능성. 업종 평균 대비 비교가 중요합니다. 성장주는 높은 PER, 가치주는 낮은 PER이 일반적.',
  'pbr': 'PBR(주가순자산비율) = 주가 ÷ BPS. PBR 1배 미만은 청산가치 이하. 금융주·제조업은 PBR 1~2배가 적정 구간으로 여겨집니다.',
  '삼성전자': '삼성전자 분석은 기업 분석 탭에서 검색하면 실시간 주가, PER/PBR, 분기 실적, 최신 뉴스를 확인할 수 있습니다.',
  '기업분석': '기업 분석 탭에서 종목명이나 티커를 검색하면 됩니다. 예: 삼성전자, 현대차, AAPL, TSLA, NVDA 등.',
  'default': '죄송합니다, 해당 질문에 대한 상세 답변은 준비되지 않았습니다. 구체적인 종목 분석은 **기업 분석 탭**을, 환율/원유 예측은 **환율/원유 탭**을 이용해주세요. Anthropic API 키를 설정하면 더 상세한 AI 답변이 가능합니다.',
};

function findAnswer(message: string): string {
  const lower = message.toLowerCase();
  for (const [key, answer] of Object.entries(KNOWLEDGE)) {
    if (key !== 'default' && lower.includes(key)) return answer;
  }
  return KNOWLEDGE.default;
}

// Anthropic API가 있으면 Claude 사용, 없으면 규칙 기반 응답
export async function POST(req: NextRequest) {
  const { messages } = await req.json();
  const lastMsg = messages[messages.length - 1]?.content ?? '';

  // Anthropic API 키가 있으면 Claude 사용
  if (process.env.ANTHROPIC_API_KEY) {
    try {
      const Anthropic = (await import('@anthropic-ai/sdk')).default;
      const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
      const response = await client.messages.create({
        model: 'claude-sonnet-4-6',
        max_tokens: 1024,
        system: `당신은 AlphaBrief의 AI 금융 어시스턴트입니다. 환율, 원유, 경제지표, 주식 분석에 대해 한국어로 전문적이고 간결하게 답변합니다. 오늘: ${new Date().toLocaleDateString('ko-KR')}`,
        messages,
      });
      const reply = response.content[0].type === 'text' ? response.content[0].text : '';
      return NextResponse.json({ reply, source: 'claude' });
    } catch (e: any) {
      console.error('Claude error:', e.message);
      // 실패 시 규칙 기반으로 폴백
    }
  }

  // 규칙 기반 응답 (API 키 없어도 동작)
  const reply = findAnswer(lastMsg);
  return NextResponse.json({ reply, source: 'rules' });
}
