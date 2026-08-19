'use client';
import { useState, useEffect } from 'react';
import { EconomicEvent } from '@/types';

const IC = { high:'#ff6b6b', medium:'#f5a623', low:'var(--text-muted)' };
const IL = { high:'고영향', medium:'중영향', low:'저영향' };
const FL: Record<string,string> = { US:'🇺🇸', EU:'🇪🇺', KR:'🇰🇷', JP:'🇯🇵', CN:'🇨🇳', INT:'🌍' };

// 예상치 대비 실제치가 높으면 초록, 낮으면 빨강으로 표시 (숫자 비교 불가하면 기본색)
const actualColor = (actual?: string, forecast?: string): string => {
  if (!actual || !forecast) return 'var(--text-primary)';
  const a = parseFloat(actual), f = parseFloat(forecast);
  if (Number.isNaN(a) || Number.isNaN(f) || a === f) return 'var(--text-primary)';
  return a > f ? '#4cd97b' : '#ff6b6b';
};

const fmtDate = (s: string) => {
  const d = new Date(s + 'T12:00:00');
  return `${d.getMonth()+1}/${d.getDate()}(${['일','월','화','수','목','금','토'][d.getDay()]})`;
};

function Card({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return <div style={{ background:'var(--bg-card)', border:'1px solid var(--border)', borderRadius:14, padding:22, ...style }}>{children}</div>;
}
function SLabel({ children }: { children: React.ReactNode }) {
  return <div style={{ fontSize:11, fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:14 }}>{children}</div>;
}

export default function CalendarView() {
  const [period, setPeriod] = useState<'week'|'month'>('week');
  const [events, setEvents] = useState<EconomicEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/events?period=${period}`)
      .then(r => r.json())
      .then(d => { setEvents(d.events || []); setLoading(false); });
  }, [period]);

  const grouped = events.reduce<Record<string,EconomicEvent[]>>((acc,e) => {
    (acc[e.date] = acc[e.date] || []).push(e); return acc;
  }, {});

  const ranked = [...events]
    .sort((a,b) => ({high:0,medium:1,low:2}[a.impact] - {high:0,medium:1,low:2}[b.impact]))
    .slice(0, 6);

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:20 }} className="fade-up">
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
        <div>
          <h1 style={{ fontSize:24, fontWeight:700, letterSpacing:'-0.03em', color:'var(--text-primary)' }}>경제 캘린더</h1>
          <p style={{ color:'var(--text-secondary)', fontSize:13, marginTop:5 }}>주요 경제지표 일정 및 중요도 순위</p>
        </div>
        <div style={{ display:'flex', gap:4, background:'var(--bg-card)', padding:4, borderRadius:9, border:'1px solid var(--border)' }}>
          {(['week','month'] as const).map(p => (
            <button key={p} onClick={() => setPeriod(p)} style={{
              padding:'7px 18px', borderRadius:7, border:'none', cursor:'pointer',
              fontFamily:'var(--font-body)',
              background: period===p ? 'var(--accent)' : 'transparent',
              color: period===p ? '#fff' : 'var(--text-secondary)',
              fontSize:13, fontWeight: period===p ? 600 : 400, transition:'all 0.15s',
            }}>{p==='week' ? '이번 주' : '이번 달'}</button>
          ))}
        </div>
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'1fr 300px', gap:16, alignItems:'start' }}>
        <Card>
          <SLabel>전체 일정</SLabel>
          {loading
            ? Array.from({length:6}).map((_,i) => <div key={i} className="skeleton" style={{ height:52, marginBottom:6 }} />)
            : Object.entries(grouped).map(([date,evs]) => (
              <div key={date} style={{ marginBottom:20 }}>
                <div style={{ fontSize:11, fontWeight:700, color:'var(--text-secondary)', fontFamily:'var(--font-mono)', marginBottom:8 }}>
                  {fmtDate(date)}
                </div>
                {evs.map(ev => (
                  <div key={ev.id} style={{
                    display:'flex', alignItems:'center', gap:12,
                    padding:'10px 13px', borderRadius:9, marginBottom:5,
                    background:'var(--bg-hover)',
                  }}>
                    <div style={{ width:3, height:36, borderRadius:2, background:IC[ev.impact], flexShrink:0 }} />
                    <span style={{ fontSize:16 }}>{FL[ev.country]??'🌍'}</span>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontSize:13, fontWeight:600, color:'var(--text-primary)', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>
                        {ev.titleKo}
                      </div>
                      <div style={{ fontSize:11, color:'var(--text-muted)', fontFamily:'var(--font-mono)', marginTop:2 }}>
                        {ev.time} KST{ev.previous && ` · 이전 ${ev.previous}`}{ev.forecast && ` · 예상 ${ev.forecast}`}
                        {ev.released && ev.actual && (
                          <> · 실제 <span style={{ color: actualColor(ev.actual, ev.forecast), fontWeight:700 }}>{ev.actual}</span></>
                        )}
                      </div>
                    </div>
                    {ev.released && ev.actual && (
                      <span style={{
                        fontSize:10, fontWeight:700, padding:'3px 9px', borderRadius:20, flexShrink:0,
                        background:'rgba(120,120,120,0.15)', color:'var(--text-secondary)',
                      }}>발표완료</span>
                    )}
                    <span style={{
                      fontSize:10, fontWeight:700, padding:'3px 9px', borderRadius:20, flexShrink:0,
                      background:`${IC[ev.impact]}22`, color:IC[ev.impact],
                    }}>{IL[ev.impact]}</span>
                  </div>
                ))}
              </div>
            ))
          }
        </Card>

        <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
          <Card>
            <SLabel>중요도 순위</SLabel>
            {ranked.map((ev,i) => (
              <div key={ev.id} style={{ display:'flex', gap:12, marginBottom:13, alignItems:'flex-start' }}>
                <div style={{
                  width:24, height:24, borderRadius:'50%', flexShrink:0,
                  fontFamily:'var(--font-mono)',
                  background: i<3 ? 'var(--accent-soft)' : 'var(--bg-hover)',
                  color: i<3 ? 'var(--accent)' : 'var(--text-secondary)',
                  display:'flex', alignItems:'center', justifyContent:'center',
                  fontSize:11, fontWeight:700,
                }}>{i+1}</div>
                <div>
                  <div style={{ fontSize:13, fontWeight:500, color:'var(--text-primary)', lineHeight:1.4 }}>{ev.titleKo}</div>
                  <div style={{ fontSize:11, color:'var(--text-muted)', marginTop:3 }}>{FL[ev.country]} {fmtDate(ev.date)} {ev.time}</div>
                </div>
              </div>
            ))}
          </Card>

          <Card style={{ background:'rgba(91,143,255,0.07)', border:'1px solid rgba(91,143,255,0.2)' }}>
            <div style={{ fontSize:12, fontWeight:700, color:'var(--accent)', marginBottom:8 }}>💡 이번 주 핵심</div>
            <p style={{ fontSize:13, color:'var(--text-secondary)', lineHeight:1.8 }}>
              NFP와 ECB 금리결정이 이번 주 최대 변수입니다. ECB 인하 시 EUR 약세 → 달러 강세로 연결되어 국내 증시 수급에 영향을 줄 수 있습니다.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
