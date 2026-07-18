import { EconomicEvent, FxPrediction, OilPrediction } from '@/types';

const addDays = (d: Date, n: number) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
const fmt = (d: Date) => d.toISOString().split('T')[0];

export const getWeeklyEvents = (): EconomicEvent[] => {
  const now = new Date();
  const day = now.getDay();
  const monday = addDays(now, day === 0 ? 1 : 1 - day);

  return [
    { id: '1', date: fmt(monday), time: '23:00', title: 'ISM Manufacturing PMI', titleKo: 'ISM 제조업 PMI', impact: 'high', country: 'US', previous: '48.7', forecast: '49.2' },
    { id: '2', date: fmt(addDays(monday, 1)), time: '22:00', title: 'Job Openings (JOLTS)', titleKo: '구인건수 (JOLTS)', impact: 'medium', country: 'US', previous: '7.19M', forecast: '7.3M' },
    { id: '3', date: fmt(addDays(monday, 2)), time: '21:15', title: 'ADP Employment Change', titleKo: 'ADP 민간고용', impact: 'high', country: 'US', previous: '155K', forecast: '163K' },
    { id: '4', date: fmt(addDays(monday, 2)), time: '23:00', title: 'ISM Services PMI', titleKo: 'ISM 서비스업 PMI', impact: 'medium', country: 'US', previous: '51.6', forecast: '51.0' },
    { id: '5', date: fmt(addDays(monday, 3)), time: '21:15', title: 'ECB Interest Rate Decision', titleKo: 'ECB 기준금리 결정', impact: 'high', country: 'EU', previous: '3.40%', forecast: '3.15%' },
    { id: '6', date: fmt(addDays(monday, 3)), time: '23:30', title: 'Initial Jobless Claims', titleKo: '신규 실업수당 청구', impact: 'medium', country: 'US', previous: '219K', forecast: '225K' },
    { id: '7', date: fmt(addDays(monday, 4)), time: '21:30', title: 'Nonfarm Payrolls (NFP)', titleKo: '비농업 고용 (NFP)', impact: 'high', country: 'US', previous: '177K', forecast: '185K' },
    { id: '8', date: fmt(addDays(monday, 4)), time: '21:30', title: 'Unemployment Rate', titleKo: '실업률', impact: 'high', country: 'US', previous: '4.2%', forecast: '4.2%' },
  ];
};

export const getMonthlyEvents = (): EconomicEvent[] => {
  const base = getWeeklyEvents();
  const now = new Date();
  const extra: EconomicEvent[] = [
    { id: '9',  date: fmt(addDays(now, 10)), time: '21:30', title: 'US CPI YoY',         titleKo: '미국 CPI 소비자물가',  impact: 'high',   country: 'US', previous: '2.3%',   forecast: '2.2%' },
    { id: '10', date: fmt(addDays(now, 11)), time: '03:00', title: 'FOMC Rate Decision', titleKo: 'FOMC 금리결정',        impact: 'high',   country: 'US', previous: '4.50%', forecast: '4.50%' },
    { id: '11', date: fmt(addDays(now, 12)), time: '03:30', title: "Fed Chair Press Conf", titleKo: '파월 기자회견',      impact: 'high',   country: 'US' },
    { id: '12', date: fmt(addDays(now, 16)), time: '09:00', title: 'BOK Rate Decision',  titleKo: '한국은행 금통위',      impact: 'high',   country: 'KR', previous: '2.75%', forecast: '2.75%' },
    { id: '13', date: fmt(addDays(now, 18)), time: '00:00', title: 'OPEC+ Meeting',      titleKo: 'OPEC+ 회의',          impact: 'high',   country: 'INT' },
    { id: '14', date: fmt(addDays(now, 22)), time: '21:30', title: 'US PCE Price Index', titleKo: 'PCE 물가지수',         impact: 'high',   country: 'US', previous: '2.1%',   forecast: '2.1%' },
    { id: '15', date: fmt(addDays(now, 24)), time: '21:30', title: 'GDP Growth Rate QoQ', titleKo: 'GDP 성장률 확정치',  impact: 'medium', country: 'US', previous: '-0.3%', forecast: '-0.2%' },
    { id: '16', date: fmt(addDays(now, 25)), time: '08:00', title: 'Korea Industrial Production', titleKo: '한국 산업생산', impact: 'medium', country: 'KR' },
  ];
  return [...base, ...extra].sort((a, b) => a.date.localeCompare(b.date));
};

export const getFxPredictions = (): FxPrediction[] => [
  { pair: 'USD/KRW', current: 1382, low: 1365, high: 1405, direction: 'up',      confidence: 72, reason: 'NFP 강세 시 달러 강세 압력 지속. ECB 인하 결정이 상대적 달러 강세 유발 가능. 1,400원 저항선 테스트 예상.' },
  { pair: 'EUR/KRW', current: 1508, low: 1485, high: 1528, direction: 'down',    confidence: 65, reason: 'ECB 금리 인하(25bp 예상) 시 유로 약세 압력. 파리 정치 불안 요소도 하방 리스크.' },
  { pair: 'JPY/KRW', current: 9.14, low: 9.01, high: 9.30,  direction: 'neutral', confidence: 57, reason: 'BOJ 정책 변화 관망 기조. 달러 강약에 연동하여 소폭 움직일 전망. 방향성 불명확.' },
  { pair: 'CNY/KRW', current: 190.3, low: 187.5, high: 193.5, direction: 'neutral', confidence: 60, reason: '미중 무역 협상 진행 중. PBOC 위안화 안정 관리 정책 지속. 큰 변동 제한적.' },
];

export const getOilPrediction = (): OilPrediction => ({
  current: 73.2,
  low: 70.5,
  high: 76.8,
  direction: 'neutral',
  confidence: 63,
  bullFactors: ['OPEC+ 자발적 감산 기조 유지', '중동 지정학 리스크 지속', '미국 여름 드라이빙 시즌 수요 증가', '달러 약세 전환 시 원유 가격 상승'],
  bearFactors: ['미국 원유 재고 예상치 상회 가능', '경기침체 우려에 따른 수요 감소 우려', '강달러 유지 시 원자재 하방 압력', 'IEA 수요 전망 하향 조정 리스크'],
  keyEvents: ['EIA 원유 재고 발표 (수요일 밤)', 'OPEC+ 정책 동향 모니터링 (목요일)', 'NFP 결과 → 경기 신호 확인 (금요일)'],
});
