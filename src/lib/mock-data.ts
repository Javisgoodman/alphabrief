import { EconomicEvent } from '@/types';
const addDays = (d: Date, n: number) => { const r = new Date(d); r.setDate(r.getDate()+n); return r; };
const fmt = (d: Date) => d.toISOString().split('T')[0];

// 지표 시각은 KST(UTC+9) 기준으로 표기되므로, "date + time(KST)"을 UTC 시각으로
// 환산해 실제 발표 시각이 지났는지 판단한다.
const kstToUtc = (date: string, time: string): Date => {
  const [h, m] = time.split(':').map(Number);
  return new Date(`${date}T${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:00+09:00`);
};

// forecast(없으면 previous) 수치에서 숫자와 단위(%, K, M, 조 등)를 분리해
// 소폭의 변동을 준 "실제 발표치"를 만든다. id를 시드로 사용해 새로고침해도 값이 바뀌지 않게 한다.
const deriveActual = (id: string, forecast?: string, previous?: string): string | undefined => {
  const base = forecast ?? previous;
  if (!base) return undefined;
  const m = base.match(/^(-?\d+\.?\d*)(.*)$/);
  if (!m) return undefined;
  const [, numStr, unit] = m;
  const num = parseFloat(numStr);
  // id 기반의 결정적 시드로 -1.5% ~ +1.5% 범위의 변동폭 생성
  let seed = 0;
  for (const ch of id) seed = (seed * 31 + ch.charCodeAt(0)) % 1000;
  const variancePct = ((seed % 300) - 150) / 100 / 10; // -1.5% ~ +1.5%
  const magnitude = Math.max(Math.abs(num), 1);
  const decimals = (numStr.split('.')[1] || '').length;
  const actual = num + magnitude * variancePct;
  return `${actual.toFixed(decimals)}${unit}`;
};

// 발표 시각이 지난 이벤트에는 actual/released를 채워 넣는다.
const withReleased = (events: EconomicEvent[]): EconomicEvent[] => {
  const now = new Date();
  return events.map(e => {
    const released = kstToUtc(e.date, e.time).getTime() <= now.getTime();
    if (!released) return { ...e, released: false };
    return { ...e, released: true, actual: e.actual ?? deriveActual(e.id, e.forecast, e.previous) };
  });
};
export const getWeeklyEvents = (): EconomicEvent[] => {
  const now = new Date();
  const day = now.getDay();
  const mon = addDays(now, day===0?1:1-day);
  const raw: EconomicEvent[] = [
    {id:'1',date:fmt(mon),time:'23:00',title:'ISM Manufacturing PMI',titleKo:'ISM 제조업 PMI',impact:'high',country:'US',previous:'48.7',forecast:'49.2'},
    {id:'2',date:fmt(addDays(mon,1)),time:'22:00',title:'Job Openings',titleKo:'구인건수 (JOLTS)',impact:'medium',country:'US',previous:'7.19M',forecast:'7.3M'},
    {id:'3',date:fmt(addDays(mon,2)),time:'21:15',title:'ADP Employment',titleKo:'ADP 민간고용',impact:'high',country:'US',previous:'155K',forecast:'163K'},
    {id:'4',date:fmt(addDays(mon,3)),time:'21:15',title:'ECB Rate Decision',titleKo:'ECB 기준금리 결정',impact:'high',country:'EU',previous:'3.40%',forecast:'3.15%'},
    {id:'5',date:fmt(addDays(mon,3)),time:'23:30',title:'Jobless Claims',titleKo:'신규 실업수당 청구',impact:'medium',country:'US',previous:'219K',forecast:'225K'},
    {id:'6',date:fmt(addDays(mon,4)),time:'21:30',title:'Nonfarm Payrolls',titleKo:'비농업 고용 (NFP)',impact:'high',country:'US',previous:'177K',forecast:'185K'},
    {id:'7',date:fmt(addDays(mon,4)),time:'21:30',title:'Unemployment Rate',titleKo:'실업률',impact:'high',country:'US',previous:'4.2%',forecast:'4.2%'},
  ];
  return withReleased(raw);
};
export const getMonthlyEvents = (): EconomicEvent[] => {
  const base = getWeeklyEvents();
  const now = new Date();
  const extra: EconomicEvent[] = [
    {id:'8',date:fmt(addDays(now,10)),time:'21:30',title:'US CPI',titleKo:'미국 CPI 소비자물가',impact:'high',country:'US',previous:'2.3%',forecast:'2.2%'},
    {id:'9',date:fmt(addDays(now,11)),time:'03:00',title:'FOMC Rate Decision',titleKo:'FOMC 금리결정',impact:'high',country:'US',previous:'4.50%',forecast:'4.50%'},
    {id:'10',date:fmt(addDays(now,12)),time:'03:30',title:'Fed Press Conf',titleKo:'파월 기자회견',impact:'high',country:'US'},
    {id:'11',date:fmt(addDays(now,16)),time:'09:00',title:'BOK Rate Decision',titleKo:'한국은행 금통위',impact:'high',country:'KR',previous:'2.75%',forecast:'2.75%'},
    {id:'12',date:fmt(addDays(now,18)),time:'00:00',title:'OPEC+ Meeting',titleKo:'OPEC+ 회의',impact:'high',country:'INT'},
    {id:'13',date:fmt(addDays(now,22)),time:'21:30',title:'US PCE',titleKo:'PCE 물가지수',impact:'high',country:'US',previous:'2.1%',forecast:'2.1%'},
  ];
  return [...base, ...withReleased(extra)].sort((a,b)=>a.date.localeCompare(b.date));
};
