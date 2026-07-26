'use client';
import { useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, Cell, ReferenceLine,
} from 'recharts';
import { Search, TrendingUp, TrendingDown, Minus, ExternalLink } from 'lucide-react';

interface QResult {
  quarter: string; revenue: number; operatingProfit: number;
  netIncome: number; eps: number; revenueGrowth?: number;
}
interface CompanyData {
  name: string; ticker: string; exchange: string;
  currentPrice: number; priceChange: number; priceChangePct: number;
  per: number; pbr: number; marketCap: string; sector: string; currency: string;
  fiftyTwoWeekHigh?: number; fiftyTwoWeekLow?: number;
  quarterlyResults: QResult[];
  upcomingEvents: { date: string; event: string }[];
  recentNews: { date: string; title: string; sentiment: 'positive'|'negative'|'neutral' }[];
  weeklyPrediction: { direction:'up'|'down'|'neutral'; targetLow:number; targetHigh:number; confidence:number; reasoning:string };
  dataSource?: string;
}

/* ── 공통 UI ── */
const Card = ({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) => (
  <div style={{ background:'var(--bg-card)', border:'1px solid var(--border)', borderRadius:14, padding:22, ...style }}>{children}</div>
);
const SLabel = ({ children }: { children: React.ReactNode }) => (
  <div style={{ fontSize:11, fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:12 }}>{children}</div>
);
const StatBox = ({ label, value, sub, color }: { label:string; value:string; sub?:string; color?:string }) => (
  <div style={{ background:'var(--bg-hover)', borderRadius:10, padding:'13px 15px' }}>
    <div style={{ fontSize:12, color:'var(--text-secondary)', marginBottom:5 }}>{label}</div>
    <div style={{ fontSize:19, fontWeight:700, fontFamily:'var(--font-mono)', color: color||'var(--text-primary)' }}>{value}</div>
    {sub && <div style={{ fontSize:11, color:'var(--text-muted)', marginTop:3 }}>{sub}</div>}
  </div>
);

/* ── 감성 배지 ── */
const SENT = {
  positive: { bg:'rgba(52,217,168,0.14)', color:'#34d9a8', label:'긍정' },
  negative: { bg:'rgba(255,107,107,0.14)', color:'#ff6b6b', label:'부정' },
  neutral:  { bg:'rgba(245,166,35,0.14)', color:'#f5a623', label:'중립' },
};

/* ── 방향 설정 ── */
const DIR = {
  up:      { Icon:TrendingUp,   text:'상승 예상', color:'#34d9a8', border:'rgba(52,217,168,0.25)',  bg:'rgba(52,217,168,0.06)' },
  down:    { Icon:TrendingDown, text:'하락 예상', color:'#ff6b6b', border:'rgba(255,107,107,0.25)', bg:'rgba(255,107,107,0.06)' },
  neutral: { Icon:Minus,        text:'횡보 예상', color:'#f5a623', border:'rgba(245,166,35,0.25)',  bg:'rgba(245,166,35,0.06)' },
};

const SUGGESTIONS = ['삼성전자','현대차','SK하이닉스','카카오','네이버','TSLA','AAPL','NVDA','MSFT','AMZN'];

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

/* ══════════════════════════════════════ */
export default function CompanyView() {
  const [query, setQuery]   = useState('');
  const [loading, setLoading] = useState(false);
  const [data, setData]     = useState<CompanyData|null>(null);
  const [error, setError]   = useState('');
  const [metric, setMetric] = useState<'revenue'|'operatingProfit'|'eps'>('revenue');

  const analyze = async (company: string) => {
    if (!company.trim()) return;
    setLoading(true); setError(''); setData(null);
    try {
      const res  = await fetch('/api/analyze', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ company }) });
      const json = await res.json();
      if (json.error) throw new Error(json.error);
      setData(json);
    } catch (e: any) { setError(e.message); }
    setLoading(false);
  };

  const metricLabel: Record<string,string> = { revenue:'매출(조원)', operatingProfit:'영업이익(조원)', eps:'EPS' };
  // 조원 단위 변환 (KRW이고 revenue > 10000이면 조원)
  const isJoWon = data?.currency === 'KRW' && (data?.quarterlyResults?.[0]?.revenue ?? 0) > 10000;
  const chartData = (data?.quarterlyResults ?? []).slice().reverse().map(q => ({
    ...q,
    name: q.quarter,
    revenueDisp:         isJoWon ? +(q.revenue / 10000).toFixed(1) : q.revenue,
    operatingProfitDisp: isJoWon ? +(q.operatingProfit / 10000).toFixed(1) : q.operatingProfit,
    netIncomeDisp:       isJoWon ? +(q.netIncome / 10000).toFixed(1) : q.netIncome,
  }));
  const metricKey = metric === 'revenue' ? 'revenueDisp' : metric === 'operatingProfit' ? 'operatingProfitDisp' : 'eps';
  const hasChart  = chartData.length > 0 && chartData.some(q => (q as any)[metricKey] !== 0);
  const priceUp   = (data?.priceChange ?? 0) >= 0;
  const predCfg   = data ? DIR[data.weeklyPrediction.direction] : null;
  const currency  = data?.currency ?? 'USD';

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:20 }} className="fade-up">

      {/* 헤더 */}
      <div>
        <h1 style={{ fontSize:24, fontWeight:700, letterSpacing:'-0.03em', color:'var(--text-primary)' }}>기업 분석</h1>
        <p style={{ color:'var(--text-secondary)', fontSize:13, marginTop:5 }}>
          Yahoo Finance 실시간 데이터 · API 키 불필요 · 국내외 종목 모두 지원
        </p>
      </div>

      {/* 검색 */}
      <Card>
        <div style={{ display:'flex', gap:10 }}>
          <div style={{ flex:1, position:'relative' }}>
            <Search size={15} style={{ position:'absolute', left:13, top:'50%', transform:'translateY(-50%)', color:'var(--text-muted)' }}/>
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => e.key==='Enter' && analyze(query)}
              placeholder="종목명 또는 티커 (삼성전자, AAPL, 005930 ...)"
              style={{ width:'100%', padding:'11px 14px 11px 38px', background:'var(--bg-hover)', border:'1px solid var(--border-hover)', borderRadius:9, color:'var(--text-primary)', fontSize:14, fontFamily:'var(--font-body)', outline:'none' }}
            />
          </div>
          <button onClick={() => analyze(query)} disabled={loading} style={{ padding:'11px 22px', background:'var(--accent)', color:'#fff', border:'none', borderRadius:9, cursor:loading?'wait':'pointer', fontSize:14, fontWeight:600, fontFamily:'var(--font-body)', opacity:loading?0.7:1, display:'flex', alignItems:'center', gap:8, transition:'opacity 0.15s' }}>
            {loading ? <><div className="spinner" style={{ width:15, height:15 }}/> 분석 중...</> : '분석하기'}
          </button>
        </div>
        <div style={{ display:'flex', gap:6, marginTop:12, flexWrap:'wrap' }}>
          {SUGGESTIONS.map(s => (
            <button key={s} onClick={() => { setQuery(s); analyze(s); }} style={{ padding:'5px 13px', borderRadius:20, border:'1px solid var(--border-hover)', background:'transparent', color:'var(--text-secondary)', fontSize:12, cursor:'pointer', fontFamily:'var(--font-body)', transition:'all 0.15s' }}>{s}</button>
          ))}
        </div>
        <div style={{ marginTop:10, fontSize:12, color:'var(--text-secondary)', display:'flex', alignItems:'center', gap:6 }}>
          <span style={{ color:'#34d9a8', fontWeight:700 }}>✓</span> Yahoo Finance 실시간 · ExchangeRate-API 환율 · 완전 무료
        </div>
      </Card>

      {/* 에러 */}
      {error && (
        <Card style={{ border:'1px solid rgba(255,107,107,0.3)', background:'rgba(255,107,107,0.06)' }}>
          <p style={{ color:'#ff6b6b', fontSize:13, fontWeight:500 }}>⚠️ {error}</p>
          <p style={{ color:'var(--text-secondary)', fontSize:12, marginTop:6 }}>
            팁: 미국 주식은 티커(AAPL, TSLA, NVDA), 한국 주식은 기업명(삼성전자, 현대차) 또는 종목코드(005930)로 검색해보세요.
          </p>
        </Card>
      )}

      {/* 스켈레톤 */}
      {loading && (
        <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
          <div className="skeleton" style={{ height:170, borderRadius:14 }}/>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
            <div className="skeleton" style={{ height:250, borderRadius:14 }}/>
            <div className="skeleton" style={{ height:250, borderRadius:14 }}/>
          </div>
          <div className="skeleton" style={{ height:130, borderRadius:14 }}/>
        </div>
      )}

      {/* 결과 */}
      {data && !loading && (
        <div style={{ display:'flex', flexDirection:'column', gap:14 }} className="fade-up">

          {/* ── 헤더 카드 ── */}
          <Card>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', flexWrap:'wrap', gap:16 }}>
              <div>
                <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:8, flexWrap:'wrap' }}>
                  <h2 style={{ fontSize:22, fontWeight:700, color:'var(--text-primary)' }}>{data.name}</h2>
                  <span style={{ fontSize:12, padding:'3px 9px', borderRadius:6, background:'var(--bg-hover)', color:'var(--text-secondary)', fontFamily:'var(--font-mono)', border:'1px solid var(--border)' }}>{data.ticker}</span>
                  <span style={{ fontSize:11, padding:'3px 9px', borderRadius:6, background:'var(--accent-soft)', color:'var(--accent)', fontWeight:700 }}>{data.exchange}</span>
                </div>
                <div style={{ fontSize:13, color:'var(--text-secondary)', marginBottom:4 }}>{data.sector} · 시가총액 {data.marketCap}</div>
                {data.fiftyTwoWeekHigh && (
                  <div style={{ fontSize:12, color:'var(--text-muted)', fontFamily:'var(--font-mono)' }}>
                    52주 {fmtPrice(data.fiftyTwoWeekLow??0, currency)} ~ {fmtPrice(data.fiftyTwoWeekHigh, currency)}
                  </div>
                )}
              </div>
              <div style={{ textAlign:'right' }}>
                <div style={{ fontSize:36, fontWeight:700, fontFamily:'var(--font-mono)', color:'var(--text-primary)', letterSpacing:'-0.02em' }}>{fmtPrice(data.currentPrice, currency)}</div>
                <div style={{ fontSize:14, fontFamily:'var(--font-mono)', marginTop:3, color:priceUp?'#34d9a8':'#ff6b6b', fontWeight:600 }}>
                  {priceUp?'▲':'▼'} {Math.abs(data.priceChange).toLocaleString(undefined,{maximumFractionDigits:2})} ({priceUp?'+':''}{data.priceChangePct.toFixed(2)}%)
                </div>
                <div style={{ fontSize:11, color:'var(--text-muted)', marginTop:6 }}>📡 {data.dataSource}</div>
              </div>
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:10, marginTop:18 }}>
              <StatBox label="PER" value={data.per?`${data.per.toFixed(1)}x`:'N/A'} sub="주가수익비율" color={data.per&&data.per<15?'#34d9a8':data.per>35?'#ff6b6b':undefined}/>
              <StatBox label="PBR" value={data.pbr?`${data.pbr.toFixed(2)}x`:'N/A'} sub="주가순자산비율"/>
              <StatBox label="시가총액" value={data.marketCap}/>
              <StatBox label="섹터" value={data.sector||'-'} sub={data.exchange}/>
            </div>
          </Card>

          {/* ── 차트 ── */}
          <Card>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:18 }}>
              <SLabel>8분기 실적 추이</SLabel>
              <div style={{ display:'flex', gap:4 }}>
                {(['revenue','operatingProfit','eps'] as const).map(m => (
                  <button key={m} onClick={()=>setMetric(m)} style={{ padding:'5px 12px', borderRadius:6, border:'1px solid var(--border)', background:metric===m?'var(--accent)':'transparent', color:metric===m?'#fff':'var(--text-secondary)', fontSize:12, cursor:'pointer', fontFamily:'var(--font-body)', fontWeight:metric===m?600:400, transition:'all 0.15s' }}>{metricLabel[m]}</button>
                ))}
              </div>
            </div>
            {hasChart ? (
              <>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={chartData} barSize={26} margin={{ top:4, right:4, bottom:0, left:0 }}>
                    <XAxis dataKey="name" tick={{ fill:'var(--text-secondary)', fontSize:11, fontFamily:'var(--font-mono)' }} axisLine={false} tickLine={false}/>
                    <YAxis tick={{ fill:'var(--text-secondary)', fontSize:10 }} axisLine={false} tickLine={false} width={60}
                      tickFormatter={v => Math.abs(v)>=1e9?`${(v/1e9).toFixed(0)}B`:Math.abs(v)>=1e6?`${(v/1e6).toFixed(0)}M`:Math.abs(v)>=1000?`${(v/1000).toFixed(0)}K`:String(v)}/>
                    <Tooltip content={<QTip/>} cursor={{ fill:'rgba(255,255,255,0.03)' }}/>
                    <ReferenceLine y={0} stroke="var(--border)"/>
                    <Bar dataKey={metricKey} name={metricLabel[metric]} radius={[4,4,0,0]}>
                      {chartData.map((entry,i) => {
                        const val = (entry as any)[metricKey];
                        return <Cell key={i} fill={val<0?'#ff6b6b':i===chartData.length-1?'var(--accent)':'rgba(91,143,255,0.35)'}/>;
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                {metric==='revenue' && (
                  <div style={{ display:'grid', gridTemplateColumns:`repeat(${chartData.length},1fr)`, gap:4, marginTop:6 }}>
                    {chartData.map((q,i)=>(
                      <div key={i} style={{ textAlign:'center', fontSize:10, fontFamily:'var(--font-mono)' }}>
                        {q.revenueGrowth!=null && <span style={{ color:q.revenueGrowth>=0?'#34d9a8':'#ff6b6b' }}>{q.revenueGrowth>=0?'+':''}{q.revenueGrowth.toFixed(1)}%</span>}
                      </div>
                    ))}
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

          {/* ── 일정 + 뉴스 ── */}
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
            <Card>
              <SLabel>주요 일정</SLabel>
              {data.upcomingEvents.map((ev,i)=>(
                <div key={i} style={{ display:'flex', gap:12, padding:'9px 0', borderBottom:i<data.upcomingEvents.length-1?'1px solid var(--border)':'none', alignItems:'flex-start' }}>
                  <span style={{ fontSize:11, fontFamily:'var(--font-mono)', color:'var(--accent)', minWidth:74, flexShrink:0, paddingTop:1 }}>{ev.date}</span>
                  <span style={{ fontSize:13, color:'var(--text-primary)', lineHeight:1.5 }}>{ev.event}</span>
                </div>
              ))}
              <a href={`https://finance.yahoo.com/quote/${data.ticker}/`} target="_blank" rel="noopener noreferrer"
                style={{ marginTop:14, display:'inline-flex', alignItems:'center', gap:5, fontSize:12, color:'var(--accent)', textDecoration:'none', padding:'7px 12px', borderRadius:7, background:'var(--accent-soft)' }}>
                Yahoo Finance에서 확인 <ExternalLink size={11}/>
              </a>
            </Card>

            <Card>
              <SLabel>최근 주요 뉴스</SLabel>
              {data.recentNews.length>0 ? data.recentNews.map((n,i)=>{
                const cfg = SENT[n.sentiment];
                return (
                  <div key={i} style={{ padding:'9px 0', borderBottom:i<data.recentNews.length-1?'1px solid var(--border)':'none' }}>
                    <div style={{ display:'flex', justifyContent:'space-between', marginBottom:4 }}>
                      <span style={{ fontSize:11, color:'var(--text-muted)', fontFamily:'var(--font-mono)' }}>{n.date}</span>
                      <span style={{ fontSize:10, fontWeight:700, padding:'2px 8px', borderRadius:20, background:cfg.bg, color:cfg.color }}>{cfg.label}</span>
                    </div>
                    <div style={{ fontSize:13, color:'var(--text-primary)', lineHeight:1.55 }}>{n.title}</div>
                  </div>
                );
              }) : <p style={{ color:'var(--text-secondary)', fontSize:13 }}>뉴스를 불러오는 중입니다...</p>}
            </Card>
          </div>

          {/* ── 주가 예측 ── */}
          {predCfg && (
            <Card style={{ background:predCfg.bg, border:`1px solid ${predCfg.border}` }}>
              <SLabel>이번 주 주가 방향성 예측</SLabel>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', flexWrap:'wrap', gap:16 }}>
                <div>
                  <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:12 }}>
                    <predCfg.Icon size={28} color={predCfg.color} strokeWidth={2.5}/>
                    <div>
                      <div style={{ fontSize:20, fontWeight:700, color:predCfg.color }}>{predCfg.text}</div>
                      <div style={{ fontSize:13, color:'var(--text-secondary)', fontFamily:'var(--font-mono)', marginTop:3 }}>
                        레인지 {fmtPrice(data.weeklyPrediction.targetLow, currency)} ~ {fmtPrice(data.weeklyPrediction.targetHigh, currency)}
                      </div>
                    </div>
                  </div>
                  <p style={{ fontSize:13, color:'var(--text-secondary)', lineHeight:1.8, maxWidth:520 }}>{data.weeklyPrediction.reasoning}</p>
                </div>
                <div style={{ textAlign:'center', flexShrink:0 }}>
                  <div style={{ fontSize:12, color:'var(--text-muted)', marginBottom:6 }}>신뢰도</div>
                  <div style={{ fontSize:38, fontWeight:700, fontFamily:'var(--font-mono)', color:predCfg.color }}>{data.weeklyPrediction.confidence}%</div>
                  <div style={{ width:80, height:5, background:'var(--bg-hover)', borderRadius:3, margin:'8px auto 0', overflow:'hidden' }}>
                    <div style={{ height:'100%', width:`${data.weeklyPrediction.confidence}%`, background:predCfg.color, borderRadius:3 }}/>
                  </div>
                </div>
              </div>
            </Card>
          )}

          <Card style={{ background:'rgba(91,143,255,0.04)', border:'1px solid rgba(91,143,255,0.1)' }}>
            <p style={{ fontSize:12, color:'var(--text-secondary)', lineHeight:1.8 }}>
              ⚠️ 본 분석은 Yahoo Finance 실시간 데이터 기반 참고 정보입니다. 실제 투자 결정 전 반드시 공시 자료와 전문가 의견을 확인하세요. 모든 투자 결과의 책임은 투자자 본인에게 있습니다.
            </p>
          </Card>
        </div>
      )}

      {/* 초기 화면 */}
      {!data && !loading && !error && (
        <Card style={{ textAlign:'center', padding:'56px 20px' }}>
          <div style={{ fontSize:44, marginBottom:14 }}>🏢</div>
          <div style={{ fontSize:16, color:'var(--text-primary)', fontWeight:600, marginBottom:6 }}>분석할 기업을 검색해보세요</div>
          <div style={{ fontSize:13, color:'var(--text-secondary)' }}>삼성전자 · 현대차 · SK하이닉스 · TSLA · AAPL · NVDA</div>
          <div style={{ fontSize:12, color:'var(--text-muted)', marginTop:8 }}>Yahoo Finance 실시간 데이터 · API 키 불필요</div>
        </Card>
      )}
    </div>
  );
}
