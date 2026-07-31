'use client';
import { useState, useEffect } from 'react';
import { FxPrediction, OilPrediction } from '@/types';
import { RefreshCw } from 'lucide-react';

function Card({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return <div style={{ background:'var(--bg-card)', border:'1px solid var(--border)', borderRadius:14, padding:22, ...style }}>{children}</div>;
}
function SLabel({ children }: { children: React.ReactNode }) {
  return <div style={{ fontSize:11, fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:14 }}>{children}</div>;
}
function ConfBar({ v, color='var(--accent)' }: { v:number; color?:string }) {
  return (
    <div style={{ display:'flex', alignItems:'center', gap:9 }}>
      <div style={{ flex:1, height:5, background:'var(--bg-hover)', borderRadius:3, overflow:'hidden' }}>
        <div style={{ height:'100%', width:`${v}%`, background:color, borderRadius:3, transition:'width 1s ease' }} />
      </div>
      <span style={{ fontSize:12, fontFamily:'var(--font-mono)', color:'var(--text-secondary)', minWidth:32 }}>{v}%</span>
    </div>
  );
}
function DirBadge({ d }: { d:'up'|'down'|'neutral' }) {
  const c = {
    up:      { icon:'↑', color:'#34d9a8', bg:'rgba(52,217,168,0.14)', label:'상승' },
    down:    { icon:'↓', color:'#ff6b6b', bg:'rgba(255,107,107,0.14)', label:'하락' },
    neutral: { icon:'→', color:'#f5a623', bg:'rgba(245,166,35,0.14)',  label:'횡보' },
  }[d];
  return <span style={{ fontSize:11, fontWeight:700, padding:'4px 11px', borderRadius:20, background:c.bg, color:c.color }}>{c.icon} {c.label}</span>;
}

interface MacroData {
  fx: (FxPrediction & { change?: number; changePct?: number })[];
  oil: OilPrediction & { change?: number; changePct?: number };
  updatedAt: string;
  sources?: { fx: string; oil: string };
}

export default function MacroView() {
  const [data, setData]     = useState<MacroData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState('');

  const load = () => {
    setLoading(true); setError('');
    fetch('/api/macro').then(r => r.json())
      .then(d => { setData(d); setLoading(false); })
      .catch(() => { setError('데이터 로드 실패'); setLoading(false); });
  };

  useEffect(() => { load(); }, []);

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:20 }} className="fade-up">
      {/* 헤더 */}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
        <div>
          <h1 style={{ fontSize:24, fontWeight:700, letterSpacing:'-0.03em', color:'var(--text-primary)' }}>환율 & 원유</h1>
          <p style={{ color:'var(--text-secondary)', fontSize:13, marginTop:5 }}>실시간 환율 및 WTI 원유 현황</p>
          {data?.sources && (
            <div style={{ display:'flex', gap:14, marginTop:7, flexWrap:'wrap' }}>
              <span style={{ fontSize:12, color:'#34d9a8', display:'flex', alignItems:'center', gap:5 }}>
                <span>●</span> 환율: {data.sources.fx}
              </span>
              <span style={{ fontSize:12, color:'#34d9a8', display:'flex', alignItems:'center', gap:5 }}>
                <span>●</span> 원유: {data.sources.oil}
              </span>
              <span style={{ fontSize:12, color:'var(--text-muted)' }}>
                {data.updatedAt ? new Date(data.updatedAt).toLocaleTimeString('ko-KR') : ''}
              </span>
            </div>
          )}
        </div>
        <button onClick={load} disabled={loading} style={{ padding:'8px 14px', borderRadius:8, border:'1px solid var(--border)', background:'transparent', color:'var(--text-secondary)', cursor:'pointer', display:'flex', alignItems:'center', gap:6, fontSize:13, fontFamily:'var(--font-body)', opacity:loading?0.5:1 }}>
          <RefreshCw size={13} className={loading ? 'spin' : ''} /> 새로고침
        </button>
      </div>

      {error && (
        <Card style={{ border:'1px solid rgba(255,107,107,0.3)', background:'rgba(255,107,107,0.06)' }}>
          <p style={{ color:'#ff6b6b', fontSize:13 }}>⚠️ {error}</p>
        </Card>
      )}

      {/* 환율 스켈레톤 */}
      {loading && (
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
          {Array.from({ length:4 }).map((_,i) => <div key={i} className="skeleton" style={{ height:200, borderRadius:14 }}/>)}
        </div>
      )}

      {/* 환율 4개 */}
      {!loading && data?.fx && (
        <>
          <SLabel>환율 실시간</SLabel>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(2,1fr)', gap:12 }}>
            {data.fx.map(fx => {
              const upDown = (fx as any).changePct ?? 0;
              const changeColor = upDown > 0 ? '#ff6b6b' : upDown < 0 ? '#34d9a8' : 'var(--text-muted)';
              return (
                <Card key={fx.pair}>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:13 }}>
                    <div>
                      <div style={{ fontSize:13, color:'var(--text-secondary)', fontFamily:'var(--font-mono)' }}>{fx.pair}</div>
                      <div style={{ fontSize:30, fontWeight:700, fontFamily:'var(--font-mono)', marginTop:3, color:'var(--text-primary)' }}>
                        {fx.current.toLocaleString()}
                      </div>
                      {(fx as any).change !== undefined && (
                        <div style={{ fontSize:12, color:changeColor, fontFamily:'var(--font-mono)', marginTop:2 }}>
                          {upDown >= 0 ? '▲' : '▼'} {Math.abs((fx as any).change).toFixed(2)} ({upDown >= 0 ? '+' : ''}{upDown.toFixed(2)}%)
                        </div>
                      )}
                    </div>
                    <DirBadge d={fx.direction} />
                  </div>

                  {/* 레인지 슬라이더 */}
                  <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:13 }}>
                    <span style={{ fontSize:11, color:'var(--text-muted)', fontFamily:'var(--font-mono)', minWidth:54, textAlign:'right' }}>{fx.low.toLocaleString()}</span>
                    <div style={{ flex:1, height:4, background:'var(--bg-hover)', borderRadius:2, position:'relative' }}>
                      <div style={{ position:'absolute', height:'100%', borderRadius:2, background:'linear-gradient(90deg,#34d9a8,#ff6b6b)', width:'100%' }} />
                      <div style={{
                        position:'absolute', top:-5, width:14, height:14,
                        borderRadius:'50%', background:'var(--accent)', border:'2px solid var(--bg-card)',
                        left:`${Math.min(95,Math.max(5,((fx.current-fx.low)/(fx.high-fx.low))*100))}%`,
                        transform:'translateX(-50%)',
                      }} />
                    </div>
                    <span style={{ fontSize:11, color:'var(--text-muted)', fontFamily:'var(--font-mono)', minWidth:54 }}>{fx.high.toLocaleString()}</span>
                  </div>

                  <p style={{ fontSize:12, color:'var(--text-secondary)', lineHeight:1.75, marginBottom:11 }}>{fx.reason}</p>
                  <div style={{ fontSize:11, color:'var(--text-muted)', marginBottom:5 }}>주간 예측 신뢰도</div>
                  <ConfBar v={fx.confidence} color={fx.direction==='up'?'#ff6b6b':fx.direction==='down'?'#34d9a8':'#f5a623'} />
                </Card>
              );
            })}
          </div>
        </>
      )}

      {/* WTI 원유 */}
      {!loading && data?.oil && (
        <>
          <SLabel>WTI 원유 실시간</SLabel>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
            <Card>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:16 }}>
                <div>
                  <div style={{ fontSize:13, color:'var(--text-secondary)' }}>WTI Crude Oil ($/bbl)</div>
                  <div style={{ fontSize:38, fontWeight:700, fontFamily:'var(--font-mono)', marginTop:4, color:'var(--text-primary)' }}>
                    ${data.oil.current}
                  </div>
                  {data.oil.change !== undefined && (
                    <div style={{ fontSize:13, fontFamily:'var(--font-mono)', marginTop:3, color: (data.oil.changePct??0) >= 0 ? '#ff6b6b' : '#34d9a8' }}>
                      {(data.oil.changePct??0) >= 0 ? '▲' : '▼'} ${Math.abs(data.oil.change).toFixed(2)} ({(data.oil.changePct??0) >= 0 ? '+' : ''}{(data.oil.changePct??0).toFixed(2)}%)
                    </div>
                  )}
                  <div style={{ fontSize:12, color:'var(--text-muted)', fontFamily:'var(--font-mono)', marginTop:4 }}>
                    주간 레인지: ${data.oil.low} ~ ${data.oil.high}
                  </div>
                </div>
                <DirBadge d={data.oil.direction} />
              </div>
              <div style={{ marginBottom:14 }}>
                <div style={{ fontSize:11, color:'var(--text-muted)', marginBottom:5 }}>주간 신뢰도</div>
                <ConfBar v={data.oil.confidence} color="#f5a623" />
              </div>
              <div style={{ borderTop:'1px solid var(--border)', paddingTop:14 }}>
                <div style={{ fontSize:11, fontWeight:700, color:'var(--text-muted)', marginBottom:10, textTransform:'uppercase', letterSpacing:'0.07em' }}>이번 주 이벤트</div>
                {data.oil.keyEvents.map((ev, i) => (
                  <div key={i} style={{ fontSize:13, color:'var(--text-secondary)', padding:'5px 0', borderBottom:i<data.oil.keyEvents.length-1?'1px solid var(--border)':'none' }}>📌 {ev}</div>
                ))}
              </div>
            </Card>

            <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
              <Card style={{ background:'rgba(52,217,168,0.05)', border:'1px solid rgba(52,217,168,0.2)' }}>
                <div style={{ fontSize:11, fontWeight:700, color:'#34d9a8', marginBottom:11, textTransform:'uppercase', letterSpacing:'0.07em' }}>↑ 상방 요인</div>
                {data.oil.bullFactors.map((f,i) => <div key={i} style={{ fontSize:13, color:'var(--text-secondary)', padding:'4px 0', lineHeight:1.6 }}>• {f}</div>)}
              </Card>
              <Card style={{ background:'rgba(255,107,107,0.05)', border:'1px solid rgba(255,107,107,0.2)' }}>
                <div style={{ fontSize:11, fontWeight:700, color:'#ff6b6b', marginBottom:11, textTransform:'uppercase', letterSpacing:'0.07em' }}>↓ 하방 요인</div>
                {data.oil.bearFactors.map((f,i) => <div key={i} style={{ fontSize:13, color:'var(--text-secondary)', padding:'4px 0', lineHeight:1.6 }}>• {f}</div>)}
              </Card>
            </div>
          </div>
        </>
      )}

      <Card style={{ background:'rgba(91,143,255,0.04)', border:'1px solid rgba(91,143,255,0.1)' }}>
        <p style={{ fontSize:12, color:'var(--text-secondary)', lineHeight:1.8 }}>
          ⚠️ 환율은 네이버 금융 실시간 데이터, 원유는 Yahoo Finance 선물(CL=F) 기준입니다. 주간 레인지 예측은 참고용이며 실제 투자 결정의 근거로 사용해서는 안 됩니다.
        </p>
      </Card>
      <style>{`.spin { animation: spin 1s linear infinite; } @keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
