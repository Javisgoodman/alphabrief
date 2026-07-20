import { EconomicEvent } from '@/types';
const addDays = (d: Date, n: number) => { const r = new Date(d); r.setDate(r.getDate()+n); return r; };
const fmt = (d: Date) => d.toISOString().split('T')[0];
export const getWeeklyEvents = (): EconomicEvent[] => {
  const now = new Date();
  const day = now.getDay();
  const mon = addDays(now, day===0?1:1-day);
  return [
    {id:'1',date:fmt(mon),time:'23:00',title:'ISM Manufacturing PMI',titleKo:'ISM 제조업 PMI',impact:'high',country:'US',previous:'48.7',forecast:'49.2'},
    {id:'2',date:fmt(addDays(mon,1)),time:'22:00',title:'Job Openings',titleKo:'구인건수 (JOLTS)',impact:'medium',country:'US',previous:'7.19M',forecast:'7.3M'},
    {id:'3',date:fmt(addDays(mon,2)),time:'21:15',title:'ADP Employment',titleKo:'ADP 민간고용',impact:'high',country:'US',previous:'155K',forecast:'163K'},
    {id:'4',date:fmt(addDays(mon,3)),time:'21:15',title:'ECB Rate Decision',titleKo:'ECB 기준금리 결정',impact:'high',country:'EU',previous:'3.40%',forecast:'3.15%'},
    {id:'5',date:fmt(addDays(mon,3)),time:'23:30',title:'Jobless Claims',titleKo:'신규 실업수당 청구',impact:'medium',country:'US',previous:'219K',forecast:'225K'},
    {id:'6',date:fmt(addDays(mon,4)),time:'21:30',title:'Nonfarm Payrolls',titleKo:'비농업 고용 (NFP)',impact:'high',country:'US',previous:'177K',forecast:'185K'},
    {id:'7',date:fmt(addDays(mon,4)),time:'21:30',title:'Unemployment Rate',titleKo:'실업률',impact:'high',country:'US',previous:'4.2%',forecast:'4.2%'},
  ];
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
  return [...base,...extra].sort((a,b)=>a.date.localeCompare(b.date));
};
