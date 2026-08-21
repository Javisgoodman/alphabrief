'use client';
import { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from 'recharts';
import { Search, ExternalLink, TrendingUp, TrendingDown, Minus, RefreshCw } from 'lucide-react';

interface QResult {
  quarter: string; revenue: number; operatingProfit: number;
  netIncome: number; eps: number; revenueGrowth?: number;
  isPreliminary?: boolean;
}
interface CompanyData {
  name: string; ticker: string; exchange: string; sector: string;
  currency: string; per: number; pbr: number; marketCap: string;
  currentPrice: number; priceChange: number; priceChangePct: number;
  fiftyTwoWeekHigh?: number; fiftyTwoWeekLow?: number;
  nxtPrice?: number | null; nxtChange?: number | null; nxtChangePct?: number | null;
  quarterlyResults: QResult[];
  upcomingEvents: { date: string; event: string }[];
  recentNews: { date: string; title: string; sentiment: 'positive'|'negative'|'neutral' }[];
  weeklyPrediction: { direction: 'up'|'down'|'neutral'; targetLow: number; targetHigh: number; confidence: number; reasoning: string };
  dataSource?: string; fetchedAt?: string;
}

function Card({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return <div style={{ background:'var(--bg-card)', border:'1px solid var(--border)', borderRadius:14, padding:22, ...style }}>{children}</div>;
}
function SLabel({ children }: { children: React.ReactNode }) {
  return <div style={{ fontSize:11, fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:14 }}>{children}</div>;
}
function StatBox({ label, value, sub, color }: { label:string; value:string; sub?:string; color?:string }) {
  return (
    <div style={{ background:'var(--bg-hover)', borderRadius:10, padding:'14px 16px' }}>
      <div style={{ fontSize:12, color:'var(--text-secondary)', marginBottom:6 }}>{label}</div>
      <div style={{ fontSize:19, fontWeight:700, fontFamily:'var(--font-mono)', color:color||'var(--text-primary)' }}>{value}</div>
      {sub && <div style={{ fontSize:11, color:'var(--text-muted)', marginTop:3 }}>{sub}</div>}
    </div>
  );
}

const SENT = {
  positive: { bg:'rgba(52,217,168,0.15)', color:'#34d9a8', label:'긍정' },
  negative: { bg:'rgba(255,107,107,0.15)', color:'#ff6b6b', label:'부정' },
  neutral:  { bg:'rgba(245,166,35,0.15)',  color:'#f5a623', label:'중립' },
};
const DIR = {
  up:      { Icon:TrendingUp,   text:'상승 예상', color:'#34d9a8', border:'rgba(52,217,168,0.25)',  bg:'rgba(52,217,168,0.06)'  },
  down:    { Icon:TrendingDown, text:'하락 예상', color:'#ff6b6b', border:'rgba(255,107,107,0.25)', bg:'rgba(255,107,107,0.06)' },
  neutral: { Icon:Minus,        text:'횡보 예상', color:'#f5a623', border:'rgba(245,166,35,0.25)',  bg:'rgba(245,166,35,0.06)'  },
};

const SUGGESTIONS = ['삼성전자','SK하이닉스','현대차','카카오','네이버','AAPL','NVDA','TSLA','MSFT','AMZN'];

const QTip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background:'var(--bg-card)', border:'1px solid var(--border)', borderRadius:8, padding:'10px 14px', fontSize:12 }}>
      <div style={{ fontWeight:700, color:'var(--text-primary)', marginBottom:4 }}>{label}</div>
      {payload.map((p: any) => (
        <div key={p.dataKey} style={{ color:'var(--text-secondary)' }}>
          {p.name}: <span style={{ color:'var(--text-primary)', fontWeight:600 }}>{typeof p.value==='number' ? p.value.toLocaleString() : p.value}</span>
        </div>
      ))}
    </div>
  );
};

function fmtPrice(p: number, currency: string) {
  if (!p) return '-';
  if (currency === 'KRW') return `${Math.round(p).toLocaleString()}원`;
  return `$${p.toLocaleString(undefined, { minimumFractionDigits:2, maximumFractionDigits:2 })}`;
}

// 값을 읽기 좋은 단위로 변환
function scaleValues(results: QResult[], currency: string) {
  if (!results.length) return { data: [], unit: '', scale: 1 };
  const maxRev = Math.max(...results.map(r => Math.abs(r.revenue)));
  let scale = 1, unit = '';
  if (currency === 'KRW') {
    if (maxRev >= 1e11)      { scale = 1e8;  unit = '(억원)'; }
    if (maxRev >= 1e13)      { scale = 1e12; unit = '(조원)'; }
  } else {
    if (maxRev >= 1e9)       { scale = 1e6;  unit = '(M$)'; }
    if (maxRev >= 1e12)      { scale = 1e9;  unit = '(B$)'; }
  }
  const data = results.slice().reverse().map(r => ({
    name: r.quarter + (r.isPreliminary ? '*' : ''),
    매출:        scale > 1 ? +(r.revenue / scale).toFixed(1) : r.revenue,
    영업이익:    scale > 1 ? +(r.operatingProfit / scale).toFixed(1) : r.operatingProfit,
    순이익:      scale > 1 ? +(r.netIncome / scale).toFixed(1) : r.netIncome,
    EPS:         r.eps,
    YoY:         r.revenueGrowth,
    isPreliminary: r.isPreliminary,
  }));
  return { data, unit, scale };
}

export default function CompanyView() {
  const [query, setQuery]     = useState('');
  const [loading, setLoading] = useState(false);
  const [data, setData]       = useState<CompanyData | null>(null);
  const [error, setError]     = useState('');
  const [metric, setMetric]   = useState<'매출'|'영업이익'|'EPS'>('영업이익');
  const [lastQuery, setLastQuery] = useState('');

  const analyze = async (company: string, silent = false) => {
    if (!company.trim()) return;
    if (!silent) { setLoading(true); setError(''); setData(null); }
    else setLoading(true);
    try {
      const res  = await fetch('/api/analyze', { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ company }) });
      const json = await res.json();
      if (json.error) throw new Error(json.error);
      setData(json); setLastQuery(company);
    } catch(e: any) { setError(e.message || '분석 실패'); }
    setLoading(false);
  };

  const { data: chartData, unit } = data ? scaleValues(data.quarterlyResults, data.currency) : { data: [], unit: '' };
  const hasChart = chartData.length > 0 && chartData.some(q => (q as any)[metric] !== 0);
  const priceUp  = (data?.priceChange ?? 0) >= 0;
  const predDir  = data ? DIR[data.weeklyPrediction.direction] : null;
  const currency = data?.currency ?? 'KRW';
  const metricLabel = `${metric} ${unit}`;

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:20 }} className="fade-up">
      <div>
        <h1 style={{ fontSize:24, fontWeight:700, letterSpacing:'-0.03em', color:'var(--text-primary)' }}>기업 분석</h1>
        <p style={{ color:'var(--text-secondary)', fontSize:13, marginTop:5 }}>
          Yahoo Finance 실시간 · 국내외 종목 · 매번 최신 데이터
        </p>
      </div>

      {/* 검색 */}
      <Card>
        <div style={{ display:'flex', gap:10 }}>
          <div style={{ flex:1, position:'relative' }}>
            <Search size={15} style={{ position:'absolute', left:13, top:'50%', transform:'translateY(-50%)', color:'var(--text-muted)' }} />
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => e.key==='Enter' && analyze(query)}
              placeholder="기업명 또는 티커 입력 (삼성전자, 현대차, AAPL, NVDA ...)"
              style={{ width:'100%', padding:'11px 14px 11px 38px', background:'var(--bg-hover)', border:'1px solid var(--border-hover)', borderRadius:9, color:'var(--text-primary)', fontSize:14, fontFamily:'var(--font-body)', outline:'none' }}
            />
          </div>
          <button onClick={() => analyze(query)} disabled={loading} style={{ padding:'11px 22px', background:'var(--accent)', color:'#fff', border:'none', borderRadius:9, cursor:loading?'wait':'pointer', fontSize:14, fontWeight:600, fontFamily:'var(--font-body)', opacity:loading?0.7:1, display:'flex', alignItems:'center', gap:8 }}>
            {loading ? <><div className="spinner" style={{ width:15, height:15 }}/> 불러오는 중...</> : '분석하기'}
          </button>
        </div>

        <div style={{ display:'flex', gap:6, marginTop:12, flexWrap:'wrap' }}>
          {SUGGESTIONS.map(s => (
            <button key={s} onClick={() => { setQuery(s); analyze(s); }} style={{ padding:'5px 13px', borderRadius:20, border:'1px solid var(--border-hover)', background:'transparent', color:'var(--text-secondary)', fontSize:12, cursor:'pointer', fontFamily:'var(--font-body)' }}>{s}</button>
          ))}
        </div>

        <div style={{ marginTop:12, fontSize:12, color:'var(--text-secondary)', display:'flex', alignItems:'center', gap:6 }}>
          <span style={{ color:'#34d9a8' }}>✓</span> 실시간 데이터 (캐시 없음) — 검색할 때마다 최신 정보 조회
        </div>
      </Card>

      {/* 에러 */}
      {error && (
        <Card style={{ border:'1px solid rgba(255,107,107,0.35)', background:'rgba(255,107,107,0.07)' }}>
          <p style={{ color:'#ff6b6b', fontSize:13, fontWeight:500, whiteSpace:'pre-line' }}>⚠️ {error}</p>
        </Card>
      )}

      {/* 스켈레톤 */}
      {loading && (
        <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
          <div className="skeleton" style={{ height:160, borderRadius:14 }}/>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
            <div className="skeleton" style={{ height:260, borderRadius:14 }}/>
            <div className="skeleton" style={{ height:260, borderRadius:14 }}/>
          </div>
          <div className="skeleton" style={{ height:120, borderRadius:14 }}/>
        </div>
      )}

      {/* 결과 */}
      {data && !loading && (
        <div style={{ display:'flex', flexDirection:'column', gap:14 }} className="fade-up">

          {/* 헤더 */}
          <Card>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', flexWrap:'wrap', gap:16 }}>
              <div>
                <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:8 }}>
                  <h2 style={{ fontSize:22, fontWeight:700, color:'var(--text-primary)' }}>{data.name}</h2>
                  <span style={{ fontSize:12, padding:'3px 9px', borderRadius:6, background:'var(--bg-hover)', color:'var(--text-secondary)', fontFamily:'var(--font-mono)', border:'1px solid var(--border)' }}>{data.ticker}</span>
                  <span style={{ fontSize:11, padding:'3px 9px', borderRadius:6, background:'var(--accent-soft)', color:'var(--accent)', fontWeight:700 }}>{data.exchange}</span>
                </div>
                <div style={{ fontSize:13, color:'var(--text-secondary)', marginBottom:4 }}>{data.sector} · 시가총액 {data.marketCap}</div>
                {data.fiftyTwoWeekHigh ? (
                  <div style={{ fontSize:12, color:'var(--text-muted)', fontFamily:'var(--font-mono)' }}>
                    52주 {fmtPrice(data.fiftyTwoWeekLow??0, currency)} ~ {fmtPrice(data.fiftyTwoWeekHigh, currency)}
                  </div>
                ) : null}
              </div>
              <div style={{ textAlign:'right' }}>
                <div style={{ fontSize:34, fontWeight:700, fontFamily:'var(--font-mono)', color:'var(--text-primary)', letterSpacing:'-0.02em' }}>
                  {fmtPrice(data.currentPrice, currency)}
                </div>
                <div style={{ fontSize:14, fontFamily:'var(--font-mono)', marginTop:3, color:priceUp?'#34d9a8':'#ff6b6b', fontWeight:600 }}>
                  {priceUp?'▲':'▼'} {Math.abs(data.priceChange).toLocaleString(undefined,{maximumFractionDigits:2})} ({priceUp?'+':''}{data.priceChangePct.toFixed(2)}%)
                </div>
                {!!data.nxtPrice && (
                  <div style={{ display:'flex', alignItems:'center', gap:6, justifyContent:'flex-end', marginTop:8 }}>
                    <span style={{ fontSize:10, fontWeight:700, padding:'2px 7px', borderRadius:5, background:'rgba(91,143,255,0.14)', color:'var(--accent)' }}>NXT</span>
                    <span style={{ fontSize:16, fontFamily:'var(--font-mono)', fontWeight:700, color:'var(--text-primary)' }}>
                      {fmtPrice(data.nxtPrice, currency)}
                    </span>
                    {data.nxtChangePct != null && (
                      <span style={{ fontSize:12, fontFamily:'var(--font-mono)', color:(data.nxtChangePct ?? 0) >= 0 ? '#34d9a8' : '#ff6b6b', fontWeight:600 }}>
                        {(data.nxtChangePct ?? 0) >= 0 ? '▲' : '▼'} {Math.abs(data.nxtChangePct ?? 0).toFixed(2)}%
                      </span>
                    )}
                  </div>
                )}
                <div style={{ fontSize:11, color:'var(--text-muted)', marginTop:6, display:'flex', alignItems:'center', gap:6, justifyContent:'flex-end' }}>
                  <span style={{ color:'#34d9a8' }}>●</span> {data.dataSource}
                  <button onClick={() => analyze(lastQuery, true)} title="새로고침" style={{ background:'none', border:'none', cursor:'pointer', color:'var(--text-muted)', padding:2, display:'flex' }}>
                    <RefreshCw size={11}/>
                  </button>
                </div>
              </div>
            </div>

            <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:10, marginTop:18 }}>
              <StatBox label="PER" value={data.per ? `${data.per.toFixed(1)}x` : 'N/A'} sub="주가수익비율"
                color={data.per && data.per < 15 ? '#34d9a8' : data.per > 35 ? '#ff6b6b' : undefined}/>
              <StatBox label="PBR" value={data.pbr ? `${data.pbr.toFixed(2)}x` : 'N/A'} sub="주가순자산비율"
                color={data.pbr && data.pbr < 1 ? '#34d9a8' : undefined}/>
              <StatBox label="시가총액" value={data.marketCap}/>
              <StatBox label="섹터" value={data.sector !== '정보 없음' ? data.sector : '-'} sub={data.exchange}/>
            </div>
          </Card>

          {/* 차트 */}
          <Card>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:18 }}>
              <SLabel>8분기 실적 추이 {unit}</SLabel>
              <div style={{ display:'flex', gap:4 }}>
                {(['영업이익','매출','EPS'] as const).map(m => (
                  <button key={m} onClick={() => setMetric(m)} style={{ padding:'5px 12px', borderRadius:6, border:'1px solid var(--border)', background:metric===m?'var(--accent)':'transparent', color:metric===m?'#fff':'var(--text-secondary)', fontSize:12, cursor:'pointer', fontFamily:'var(--font-body)', fontWeight:metric===m?600:400 }}>{m}</button>
                ))}
              </div>
            </div>

            {hasChart ? (
              <>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={chartData} barSize={28} margin={{ top:4, right:4, bottom:0, left:0 }}>
                    <XAxis dataKey="name" tick={{ fill:'var(--text-secondary)', fontSize:11, fontFamily:'var(--font-mono)' }} axisLine={false} tickLine={false}/>
                    <YAxis tick={{ fill:'var(--text-secondary)', fontSize:10 }} axisLine={false} tickLine={false} width={58}
                      tickFormatter={v => Math.abs(v) >= 1000 ? `${(v/1000).toFixed(0)}K` : String(v)}/>
                    <Tooltip content={<QTip/>} cursor={{ fill:'rgba(255,255,255,0.03)' }}/>
                    <ReferenceLine y={0} stroke="var(--border)"/>
                    <Bar dataKey={metric} name={metricLabel} radius={[4,4,0,0]}>
                      {chartData.map((entry, i) => {
                        const val = (entry as any)[metric];
                        const isLatest = i === chartData.length - 1;
                        return <Cell key={i} fill={val < 0 ? '#ff6b6b' : isLatest ? 'var(--accent)' : '#2a3550'}/>;
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                {/* YoY 성장률 */}
                {metric === '매출' && (
                  <div style={{ display:'grid', gridTemplateColumns:`repeat(${chartData.length},1fr)`, gap:4, marginTop:6 }}>
                    {chartData.map((q, i) => (
                      <div key={i} style={{ textAlign:'center', fontSize:10, fontFamily:'var(--font-mono)' }}>
                        {q.YoY != null && <span style={{ color:q.YoY>=0?'#34d9a8':'#ff6b6b' }}>{q.YoY>=0?'+':''}{q.YoY}%</span>}
                      </div>
                    ))}
                  </div>
                )}
                {chartData.some((q: any) => q.isPreliminary) && (
                  <div style={{ fontSize:11, color:'var(--text-muted)', marginTop:10 }}>
                    * 잠정치 — 최근 발표된 실적으로, 정식 확정 시 소폭 정정될 수 있습니다.
                  </div>
                )}
              </>
            ) : (
              <div style={{ height:220, display:'flex', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:10 }}>
                <div style={{ fontSize:32 }}>📊</div>
                <div style={{ fontSize:14, color:'var(--text-secondary)', fontWeight:500 }}>실적 데이터를 불러오지 못했습니다</div>
                <div style={{ fontSize:12, color:'var(--text-muted)' }}>다른 지표를 선택하거나 잠시 후 다시 시도해주세요</div>
              </div>
            )}
          </Card>

          {/* 일정 + 뉴스 */}
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
            <Card>
              <SLabel>주요 일정</SLabel>
              {data.upcomingEvents.map((ev, i) => (
                <div key={i} style={{ display:'flex', gap:12, padding:'9px 0', borderBottom:i<data.upcomingEvents.length-1?'1px solid var(--border)':'none', alignItems:'flex-start' }}>
                  <span style={{ fontSize:11, fontFamily:'var(--font-mono)', color:'var(--accent)', minWidth:90, paddingTop:1, flexShrink:0 }}>{ev.date}</span>
                  <span style={{ fontSize:13, color:'var(--text-primary)', lineHeight:1.5 }}>{ev.event}</span>
                </div>
              ))}
              <a href={`https://finance.yahoo.com/quote/${data.ticker}/`} target="_blank" rel="noopener noreferrer"
                style={{ marginTop:14, display:'inline-flex', alignItems:'center', gap:5, fontSize:12, color:'var(--accent)', textDecoration:'none', padding:'7px 12px', borderRadius:7, background:'var(--accent-soft)' }}>
                Yahoo Finance에서 더보기 <ExternalLink size={11}/>
              </a>
            </Card>

            <Card>
              <SLabel>최근 주요 뉴스</SLabel>
              {data.recentNews.length > 0 ? data.recentNews.map((n, i) => {
                const cfg = SENT[n.sentiment];
                return (
                  <div key={i} style={{ padding:'9px 0', borderBottom:i<data.recentNews.length-1?'1px solid var(--border)':'none' }}>
                    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:4 }}>
                      <span style={{ fontSize:11, color:'var(--text-muted)', fontFamily:'var(--font-mono)' }}>{n.date}</span>
                      <span style={{ fontSize:10, fontWeight:700, padding:'2px 8px', borderRadius:20, background:cfg.bg, color:cfg.color }}>{cfg.label}</span>
                    </div>
                    <div style={{ fontSize:13, color:'var(--text-primary)', lineHeight:1.55 }}>{n.title}</div>
                  </div>
                );
              }) : (
                <div style={{ fontSize:13, color:'var(--text-muted)', padding:'20px 0', textAlign:'center' }}>뉴스 데이터 없음</div>
              )}
            </Card>
          </div>

          {/* 주가 예측 */}
          {predDir && (
            <Card style={{ background:predDir.bg, border:`1px solid ${predDir.border}` }}>
              <SLabel>이번 주 주가 방향성 예측</SLabel>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', flexWrap:'wrap', gap:16 }}>
                <div>
                  <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:12 }}>
                    <predDir.Icon size={28} color={predDir.color} strokeWidth={2.5}/>
                    <div>
                      <div style={{ fontSize:20, fontWeight:700, color:predDir.color }}>{predDir.text}</div>
                      <div style={{ fontSize:13, color:'var(--text-secondary)', fontFamily:'var(--font-mono)', marginTop:3 }}>
                        레인지: {fmtPrice(data.weeklyPrediction.targetLow, currency)} ~ {fmtPrice(data.weeklyPrediction.targetHigh, currency)}
                      </div>
                    </div>
                  </div>
                  <p style={{ fontSize:13, color:'var(--text-secondary)', lineHeight:1.8, maxWidth:520 }}>{data.weeklyPrediction.reasoning}</p>
                </div>
                <div style={{ textAlign:'center', flexShrink:0 }}>
                  <div style={{ fontSize:12, color:'var(--text-muted)', marginBottom:6 }}>AI 신뢰도</div>
                  <div style={{ fontSize:36, fontWeight:700, fontFamily:'var(--font-mono)', color:predDir.color }}>{data.weeklyPrediction.confidence}%</div>
                  <div style={{ width:80, height:5, background:'var(--bg-hover)', borderRadius:3, margin:'8px auto 0', overflow:'hidden' }}>
                    <div style={{ height:'100%', width:`${data.weeklyPrediction.confidence}%`, background:predDir.color, borderRadius:3 }}/>
                  </div>
                </div>
              </div>
            </Card>
          )}

          <Card style={{ background:'rgba(91,143,255,0.04)', border:'1px solid rgba(91,143,255,0.1)' }}>
            <p style={{ fontSize:12, color:'var(--text-secondary)', lineHeight:1.8 }}>
              ⚠️ 데이터 출처: Yahoo Finance 실시간 (검색 시마다 최신 데이터 fetch). 주가 예측은 기술적 모멘텀 기반 참고 정보이며 투자 권유가 아닙니다.
              {data.fetchedAt && <span style={{ color:'var(--text-muted)', marginLeft:8 }}>조회: {new Date(data.fetchedAt).toLocaleString('ko-KR')}</span>}
            </p>
          </Card>
        </div>
      )}

      {/* 초기 */}
      {!data && !loading && !error && (
        <Card style={{ textAlign:'center', padding:'56px 20px' }}>
          <div style={{ fontSize:44, marginBottom:14 }}>🏢</div>
          <div style={{ fontSize:16, color:'var(--text-primary)', fontWeight:600, marginBottom:6 }}>분석할 기업을 검색해보세요</div>
          <div style={{ fontSize:13, color:'var(--text-secondary)' }}>삼성전자 · 현대차 · SK하이닉스 · AAPL · NVDA · TSLA</div>
          <div style={{ fontSize:12, color:'var(--text-muted)', marginTop:8 }}>검색할 때마다 Yahoo Finance에서 최신 데이터를 실시간으로 가져옵니다</div>
        </Card>
      )}
    </div>
  );
}
