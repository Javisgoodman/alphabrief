import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';

// 종목명 → 티커 매핑
const TICKER_MAP: Record<string, string> = {
  '삼성전자': '005930.KS', '삼성': '005930.KS',
  '현대차': '005380.KS', '현대자동차': '005380.KS',
  'sk하이닉스': '000660.KS', '하이닉스': '000660.KS', 'sk하이': '000660.KS',
  '카카오': '035720.KS', '네이버': '035420.KS', 'naver': '035420.KS',
  '셀트리온': '068270.KS', 'lg전자': '066570.KS',
  '기아': '000270.KS', '기아차': '000270.KS',
  'kb금융': '105560.KS', '신한지주': '055550.KS',
  'lg에너지솔루션': '373220.KS', '엔씨소프트': '036570.KS',
};

function resolveTicker(input: string): string {
  const lower = input.toLowerCase().trim();
  if (TICKER_MAP[lower]) return TICKER_MAP[lower];
  if (/^\d{6}$/.test(input)) return `${input}.KS`;
  return input.toUpperCase();
}

function sentimentFromTitle(title: string): 'positive' | 'negative' | 'neutral' {
  const t = title.toLowerCase();
  const pos = ['상승','급등','호실적','흑자','최대','신고가','beat','surge','gain','record','upgrade','strong','growth'];
  const neg = ['하락','급락','손실','적자','우려','소송','벌금','경고','하향','miss','fall','drop','loss','warn','downgrade','weak'];
  if (pos.some(w => t.includes(w))) return 'positive';
  if (neg.some(w => t.includes(w))) return 'negative';
  return 'neutral';
}

export async function POST(req: NextRequest) {
  const { company } = await req.json();
  if (!company?.trim()) return NextResponse.json({ error: '기업명을 입력해주세요.' }, { status: 400 });

  // Claude API 키가 없으면 mock 데이터 반환
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: 'Anthropic API 키가 필요합니다. Vercel 환경변수에 ANTHROPIC_API_KEY를 추가해주세요.' }, { status: 503 });
  }

  const ticker = resolveTicker(company);
  const today = new Date().toISOString().split('T')[0];
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

  const prompt = `오늘 날짜는 ${today}입니다. "${company}" (티커: ${ticker}) 기업을 분석해주세요.

아래 JSON 형식으로만 응답하세요. 마크다운 없이 순수 JSON만 출력하세요.

{
  "name": "회사 정식명칭",
  "ticker": "${ticker}",
  "exchange": "KRX 또는 KOSDAQ 또는 NYSE 또는 NASDAQ",
  "currentPrice": 숫자(최신 주가, 원 또는 달러),
  "priceChange": 숫자(전일 대비 변동액),
  "priceChangePct": 숫자(전일 대비 변동률 %),
  "per": 숫자(PER, 없으면 0),
  "pbr": 숫자(PBR, 없으면 0),
  "marketCap": "시가총액 문자열 (예: 400조원, $2.8T)",
  "sector": "업종 한국어",
  "currency": "KRW 또는 USD",
  "fiftyTwoWeekHigh": 숫자,
  "fiftyTwoWeekLow": 숫자,
  "quarterlyResults": [
    {"quarter":"2025Q1","revenue":숫자(억원 또는 백만달러),"operatingProfit":숫자,"netIncome":숫자,"eps":숫자(원 또는 달러),"revenueGrowth":숫자(YoY%)},
    ... 총 8개 분기, 최신순
  ],
  "upcomingEvents": [
    {"date":"YYYY-MM-DD","event":"일정명"},
    ... 3~5개
  ],
  "recentNews": [
    {"date":"YYYY-MM-DD","title":"뉴스 제목 한국어","sentiment":"positive 또는 negative 또는 neutral"},
    ... 5개
  ],
  "weeklyPrediction": {
    "direction": "up 또는 down 또는 neutral",
    "targetLow": 숫자,
    "targetHigh": 숫자,
    "confidence": 숫자(0~100),
    "reasoning": "이번 주 주가 예측 근거 2~3문장"
  }
}

최신 공개 데이터 기반으로 최대한 정확하게 작성하세요. 8분기는 가장 최신 분기부터 역순으로 정렬하세요.`;

  try {
    const message = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 3000,
      messages: [{ role: 'user', content: prompt }],
    });

    const raw = message.content[0].type === 'text' ? message.content[0].text : '';
    const cleaned = raw.replace(/```json\n?|```\n?/g, '').trim();
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('JSON을 찾을 수 없습니다');

    const data = JSON.parse(jsonMatch[0]);

    // 뉴스 감성 재검증
    if (data.recentNews) {
      data.recentNews = data.recentNews.map((n: any) => ({
        ...n,
        sentiment: n.sentiment || sentimentFromTitle(n.title),
      }));
    }

    return NextResponse.json({ ...data, dataSource: 'Claude AI 분석' });
  } catch (e: any) {
    console.error('Analyze error:', e);
    return NextResponse.json({ error: `분석 실패: ${e.message}` }, { status: 500 });
  }
}
