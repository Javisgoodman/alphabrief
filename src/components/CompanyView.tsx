'use client';
import { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Search } from 'lucide-react';
import { CompanyAnalysis } from '@/types';

function Card({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 12, padding: 20, ...style }}>{children}</div>;
}
function SLabel({ children }: { children: React.ReactNode }) {
  return <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 12 }}>{children}</div>;
}
function Stat({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <div style={{ background: 'var(--bg-hover)', borderRadius: 8, padding: '12px 14px' }}>
      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 700, fontFamily: 'var(--font-mono)', color: color || 'var(--text-primary)' }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

const SUGGESTIONS = ['삼성전자', '현대차', 'TSLA', 'AAPL', 'NVDA', 'SK하이닉스', 'MSFT', '카카오'];

const SENTIMENT_CFG = {
  positive: { color: 'var(--accent-green)', bg: 'rgba(45,212,160,0.1)', label: '긍정' },
  negative: { color: 'var(--accent-red)',   bg: 'rgba(255,107,107,0.1)', label: '부정' },
  neutral:  { color: 'var(--accent-amber)', bg: 'rgba(245,166,35,0.1)', label: '중립' },
};

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, padding: '10px 14px', fontSize: 12 }}>
      <div style={{ fontWeight: 600, marginBottom: 4 }}>{label}</div>
      {payload.map((p: any) => (
        <div key={p.name} style={{ color: p.color }}>{p.name}: {p.value?.toLocaleString()}</div>
      ))}
    </div>
  );
};

export default function CompanyView() {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<CompanyAnalysis | null>(null);
  const [error, setError] = useState('');
  const [chartMetric, setChartMetric] = useState<'revenue' | 'operatingProfit' | 'netIncome'>('revenue');

  const analyze = async (company: string) => {
    if (!company.trim()) return;
    setLoading(true); setError(''); setData(null);
    try {
      const res = await fetch('/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ company }) });
      const json = await res.json();
      if (json.error) throw new Error(json.error);
      setData(json);
    } catch (e: any) {
      setError(e.message || '분석 실패');
    }
    setLoading(false);
  };

  const metricLabel = { revenue: '매출', operatingProfit: '영업이익', netIncome: '순이익' };
  const chartData = data?.quarterlyResults.slice().reverse().map(q => ({
    name: q.quarter, revenue: q.revenue, operatingProfit: q.operatingProfit, netIncome: q.netIncome,
    growth: q.revenueGrowth,
  })) || [];

  const priceColor = data && data.priceChange >= 0 ? 'var(--accent-green)' : 'var(--accent-red)';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }} className="fade-up">
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.03em' }}>기업 분석</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>8분기 실적 추이 · PER/PBR · 주요 일정 · 최근 뉴스 · 주가 예측</p>
      </div>

      {/* Search */}
      <Card>
        <div style={{ display: 'flex', gap: 8 }}>
          <div style={{ flex: 1, position: 'relative' }}>
            <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && analyze(query)}
              placeholder="기업명 또는 티커 입력 (예: 삼성전자, AAPL, NVDA)"
              style={{
                width: '100%', padding: '10px 12px 10px 36px',
                background: 'var(--bg-hover)', border: '1px solid var(--border)',
                borderRadius: 8, color: 'var(--text-primary)', fontSize: 13,
                fontFamily: 'var(--font-body)', outline: 'none',
              }}
            />
          </div>
          <button onClick={() => analyze(query)} disabled={loading} style={{
            padding: '10px 20px', background: 'var(--accent)', color: '#fff',
            border: 'none', borderRadius: 8, cursor: loading ? 'wait' : 'pointer',
            fontSize: 13, fontWeight: 600, fontFamily: 'var(--font-body)',
            opacity: loading ? 0.7 : 1, display: 'flex', alignItems: 'center', gap: 6,
          }}>
            {loading ? <><div className="spinner" style={{ width: 14, height: 14 }} /> 분석 중...</> : '분석하기'}
          </button>
        </div>
        <div style={{ display: 'flex', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
          {SUGGESTIONS.map(s => (
            <button key={s} onClick={() => { setQuery(s); analyze(s); }} style={{
              padding: '4px 12px', borderRadius: 20, border: '1px solid var(--border)',
              background: 'transparent', color: 'var(--text-secondary)', fontSize: 12,
              cursor: 'pointer', fontFamily: 'var(--font-body)', transition: 'all 0.15s',
            }}>{s}</button>
          ))}
        </div>
      </Card>

      {error && <Card style={{ border: '1px solid rgba(255,107,107,0.3)', background: 'rgba(255,107,107,0.05)' }}>
        <p style={{ color: 'var(--accent-red)', fontSize: 13 }}>⚠️ {error}</p>
      </Card>}

      {loading && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton" style={{ height: 160, borderRadius: 12 }} />)}
        </div>
      )}

      {data && !loading && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }} className="fade-up">
          {/* Header */}
          <Card>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                  <h2 style={{ fontSize: 20, fontWeight: 700 }}>{data.name}</h2>
                  <span style={{ fontSize: 12, padding: '3px 8px', borderRadius: 6, background: 'var(--bg-hover)', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
                    {data.ticker} · {data.exchange}
                  </span>
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{data.sector} · 시가총액 {data.marketCap}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 28, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>{data.currentPrice.toLocaleString()}</div>
                <div style={{ fontSize: 13, color: priceColor, fontFamily: 'var(--font-mono)' }}>
                  {data.priceChange >= 0 ? '▲' : '▼'} {Math.abs(data.priceChange).toLocaleString()} ({data.priceChangePct > 0 ? '+' : ''}{data.priceChangePct.toFixed(2)}%)
                </div>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginTop: 16 }}>
              <Stat label="PER" value={`${data.per}x`} sub="주가수익비율" />
              <Stat label="PBR" value={`${data.pbr}x`} sub="주가순자산비율" />
              <Stat label="섹터" value={data.sector} />
              <Stat label="거래소" value={data.exchange} sub={data.ticker} />
            </div>
          </Card>

          {/* Chart */}
          <Card>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <SLabel>8분기 실적 추이</SLabel>
              <div style={{ display: 'flex', gap: 4 }}>
                {(['revenue', 'operatingProfit', 'netIncome'] as const).map(m => (
                  <button key={m} onClick={() => setChartMetric(m)} style={{
                    padding: '4px 10px', borderRadius: 6, border: '1px solid var(--border)',
                    background: chartMetric === m ? 'var(--accent)' : 'transparent',
                    color: chartMetric === m ? '#fff' : 'var(--text-secondary)',
                    fontSize: 11, cursor: 'pointer', fontFamily: 'var(--font-body)', fontWeight: chartMetric === m ? 600 : 400,
                  }}>{metricLabel[m]}</button>
                ))}
              </div>
            </div>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={chartData} barSize={28}>
                <XAxis dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 11, fontFamily: 'var(--font-mono)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} width={60} tickFormatter={v => v >= 1000 ? `${(v/1000).toFixed(0)}K` : String(v)} />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                <Bar dataKey={chartMetric} name={metricLabel[chartMetric]} radius={[4, 4, 0, 0]}>
                  {chartData.map((entry, index) => (
                    <Cell key={index} fill={index === chartData.length - 1 ? 'var(--accent)' : 'var(--bg-hover)'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(chartData.length, 8)}, 1fr)`, gap: 4, marginTop: 8 }}>
              {chartData.map((q, i) => (
                <div key={i} style={{ textAlign: 'center' }}>
                  {q.growth !== undefined && (
                    <span style={{ fontSize: 10, color: q.growth >= 0 ? 'var(--accent-green)' : 'var(--accent-red)', fontFamily: 'var(--font-mono)' }}>
                      {q.growth >= 0 ? '+' : ''}{q.growth.toFixed(1)}%
                    </span>
                  )}
                </div>
              ))}
            </div>
          </Card>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            {/* Events */}
            <Card>
              <SLabel>주요 일정</SLabel>
              {data.upcomingEvents.map((ev, i) => (
                <div key={i} style={{ display: 'flex', gap: 12, padding: '8px 0', borderBottom: i < data.upcomingEvents.length - 1 ? '1px solid var(--border)' : 'none', alignItems: 'flex-start' }}>
                  <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--accent)', minWidth: 80, paddingTop: 1 }}>{ev.date}</span>
                  <span style={{ fontSize: 13, color: 'var(--text-primary)' }}>{ev.event}</span>
                </div>
              ))}
            </Card>

            {/* News */}
            <Card>
              <SLabel>최근 주요 뉴스</SLabel>
              {data.recentNews.map((n, i) => {
                const cfg = SENTIMENT_CFG[n.sentiment];
                return (
                  <div key={i} style={{ padding: '8px 0', borderBottom: i < data.recentNews.length - 1 ? '1px solid var(--border)' : 'none' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{n.date}</span>
                      <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 20, background: cfg.bg, color: cfg.color }}>{cfg.label}</span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-primary)', lineHeight: 1.5 }}>{n.title}</div>
                  </div>
                );
              })}
            </Card>
          </div>

          {/* Weekly prediction */}
          <Card style={{
            background: data.weeklyPrediction.direction === 'up'
              ? 'rgba(45,212,160,0.06)' : data.weeklyPrediction.direction === 'down'
              ? 'rgba(255,107,107,0.06)' : 'rgba(245,166,35,0.06)',
            border: `1px solid ${data.weeklyPrediction.direction === 'up' ? 'rgba(45,212,160,0.2)' : data.weeklyPrediction.direction === 'down' ? 'rgba(255,107,107,0.2)' : 'rgba(245,166,35,0.2)'}`,
          }}>
            <SLabel>이번 주 주가 예측</SLabel>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                  <span style={{ fontSize: 28, }}>
                    {data.weeklyPrediction.direction === 'up' ? '📈' : data.weeklyPrediction.direction === 'down' ? '📉' : '➡️'}
                  </span>
                  <div>
                    <div style={{
                      fontSize: 18, fontWeight: 700,
                      color: data.weeklyPrediction.direction === 'up' ? 'var(--accent-green)' : data.weeklyPrediction.direction === 'down' ? 'var(--accent-red)' : 'var(--accent-amber)',
                    }}>
                      {data.weeklyPrediction.direction === 'up' ? '상승 예상' : data.weeklyPrediction.direction === 'down' ? '하락 예상' : '횡보 예상'}
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
                      목표 레인지: {data.weeklyPrediction.targetLow.toLocaleString()} ~ {data.weeklyPrediction.targetHigh.toLocaleString()}
                    </div>
                  </div>
                </div>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.75, maxWidth: 500 }}>{data.weeklyPrediction.reasoning}</p>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>AI 신뢰도</div>
                <div style={{ fontSize: 32, fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>{data.weeklyPrediction.confidence}%</div>
                <div style={{ width: 80, height: 6, background: 'var(--bg-hover)', borderRadius: 3, margin: '6px auto 0', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${data.weeklyPrediction.confidence}%`, background: 'var(--accent)', borderRadius: 3 }} />
                </div>
              </div>
            </div>
          </Card>

          <Card style={{ background: 'rgba(79,125,255,0.04)', border: '1px solid rgba(79,125,255,0.1)' }}>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.75 }}>
              ⚠️ 본 분석 및 주가 예측은 AI가 생성한 참고 정보입니다. 실제 투자 결정 전 반드시 전문가 의견과 공시 자료를 확인하세요. 모든 투자 결과의 책임은 투자자 본인에게 있습니다.
            </p>
          </Card>
        </div>
      )}

      {!data && !loading && !error && (
        <Card style={{ textAlign: 'center', padding: '50px 20px' }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>🏢</div>
          <div style={{ fontSize: 15, color: 'var(--text-secondary)', fontWeight: 500 }}>분석할 기업을 검색해보세요</div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 6 }}>삼성전자 · 현대차 · TSLA · AAPL · NVDA 등</div>
        </Card>
      )}
    </div>
  );
}
