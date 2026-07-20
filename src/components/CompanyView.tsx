'use client';
import { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Search, ExternalLink } from 'lucide-react';

interface QuarterlyResult {
  quarter: string;
  revenue: number;
  operatingProfit: number;
  netIncome: number;
  eps: number;
  revenueGrowth?: number;
}

interface CompanyData {
  name: string;
  ticker: string;
  exchange: string;
  currentPrice: number;
  priceChange: number;
  priceChangePct: number;
  per: number;
  pbr: number;
  marketCap: string;
  sector: string;
  currency: string;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
  quarterlyResults: QuarterlyResult[];
  upcomingEvents: { date: string; event: string }[];
  recentNews: { date: string; title: string; sentiment: 'positive' | 'negative' | 'neutral' }[];
  weeklyPrediction: {
    direction: 'up' | 'down' | 'neutral';
    targetLow: number;
    targetHigh: number;
    confidence: number;
    reasoning: string;
  };
  dataSource?: string;
}

function Card({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 12, padding: 20, ...style }}>
      {children}
    </div>
  );
}
function SLabel({ children }: { children: React.ReactNode }) {
  return <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 12 }}>{children}</div>;
}
function StatBox({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <div style={{ background: 'var(--bg-hover)', borderRadius: 8, padding: '12px 14px' }}>
      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 18, fontWeight: 700, fontFamily: 'var(--font-mono)', color: color || 'var(--text-primary)' }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

const SENTIMENT = {
  positive: { color: 'var(--accent-green)', bg: 'rgba(45,212,160,0.1)', label: '긍정' },
  negative: { color: 'var(--accent-red)',   bg: 'rgba(255,107,107,0.1)', label: '부정' },
  neutral:  { color: 'var(--accent-amber)', bg: 'rgba(245,166,35,0.1)',  label: '중립' },
};

const DIR_CFG = {
  up:      { emoji: '📈', text: '상승 예상', color: 'var(--accent-green)' },
  down:    { emoji: '📉', text: '하락 예상', color: 'var(--accent-red)' },
  neutral: { emoji: '➡️', text: '횡보 예상', color: 'var(--accent-amber)' },
};

const SUGGESTIONS = ['삼성전자', '현대차', 'SK하이닉스', '카카오', '네이버', 'TSLA', 'AAPL', 'NVDA', 'MSFT', 'AMZN'];

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, padding: '10px 14px', fontSize: 12 }}>
      <div style={{ fontWeight: 600, marginBottom: 4 }}>{label}</div>
      {payload.map((p: any) => (
        <div key={p.name} style={{ color: p.color }}>EPS: {p.value}</div>
      ))}
    </div>
  );
};

export default function CompanyView() {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<CompanyData | null>(null);
  const [error, setError] = useState('');

  const analyze = async (company: string) => {
    if (!company.trim()) return;
    setLoading(true); setError(''); setData(null);
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company }),
      });
      const json = await res.json();
      if (json.error) throw new Error(json.error);
      setData(json);
    } catch (e: any) {
      setError(e.message || '분석 실패');
    }
    setLoading(false);
  };

  const priceColor = data ? (data.priceChange >= 0 ? 'var(--accent-red)' : 'var(--accent-green)') : 'var(--text-primary)';
  const epsData = data?.quarterlyResults?.filter(q => q.eps !== 0) || [];
  const hasEps = epsData.length > 0;
  const predDir = data ? DIR_CFG[data.weeklyPrediction.direction] : null;

  const formatPrice = (p: number, currency: string) => {
    if (currency === 'KRW') return `${p.toLocaleString()}원`;
    return `$${p.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }} className="fade-up">
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.03em' }}>기업 분석</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
          Yahoo Finance 실시간 데이터 · API 키 불필요 · 국내외 종목 모두 지원
        </p>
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
              placeholder="기업명 또는 티커 (삼성전자, AAPL, 005930.KS ...)"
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
            {loading ? <><div className="spinner" style={{ width: 14, height: 14 }} /> 불러오는 중...</> : '분석하기'}
          </button>
        </div>

        <div style={{ display: 'flex', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
          {SUGGESTIONS.map(s => (
            <button key={s} onClick={() => { setQuery(s); analyze(s); }} style={{
              padding: '4px 12px', borderRadius: 20,
              border: '1px solid var(--border)', background: 'transparent',
              color: 'var(--text-secondary)', fontSize: 12, cursor: 'pointer',
              fontFamily: 'var(--font-body)', transition: 'all 0.15s',
            }}>{s}</button>
          ))}
        </div>

        <div style={{ marginTop: 10, fontSize: 12, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
          ✅ Yahoo Finance 실시간 데이터 사용 — Anthropic API 키 불필요
        </div>
      </Card>

      {error && (
        <Card style={{ border: '1px solid rgba(255,107,107,0.3)', background: 'rgba(255,107,107,0.05)' }}>
          <p style={{ color: 'var(--accent-red)', fontSize: 13 }}>⚠️ {error}</p>
          <p style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 6 }}>
            팁: 미국 주식은 티커(AAPL, TSLA), 한국 주식은 기업명(삼성전자, 현대차) 또는 종목코드(005930)로 검색해보세요.
          </p>
        </Card>
      )}

      {loading && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 160, borderRadius: 12 }} />
          ))}
        </div>
      )}

      {data && !loading && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }} className="fade-up">

          {/* Header */}
          <Card>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                  <h2 style={{ fontSize: 20, fontWeight: 700 }}>{data.name}</h2>
                  <span style={{ fontSize: 12, padding: '3px 8px', borderRadius: 6, background: 'var(--bg-hover)', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
                    {data.ticker}
                  </span>
                  <span style={{ fontSize: 11, padding: '3px 8px', borderRadius: 6, background: 'var(--accent-soft)', color: 'var(--accent)' }}>
                    {data.exchange}
                  </span>
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  {data.sector} · 시가총액 {data.marketCap}
                </div>
                {data.fiftyTwoWeekHigh && (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4, fontFamily: 'var(--font-mono)' }}>
                    52주 범위: {formatPrice(data.fiftyTwoWeekLow!, data.currency)} ~ {formatPrice(data.fiftyTwoWeekHigh, data.currency)}
                  </div>
                )}
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 32, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                  {formatPrice(data.currentPrice, data.currency)}
                </div>
                <div style={{ fontSize: 14, color: priceColor, fontFamily: 'var(--font-mono)', marginTop: 2 }}>
                  {data.priceChange >= 0 ? '▲' : '▼'} {Math.abs(data.priceChange).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                  {' '}({data.priceChangePct >= 0 ? '+' : ''}{data.priceChangePct.toFixed(2)}%)
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>📡 {data.dataSource}</div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginTop: 16 }}>
              <StatBox label="PER" value={data.per ? `${data.per.toFixed(1)}x` : 'N/A'} sub="주가수익비율" />
              <StatBox label="PBR" value={data.pbr ? `${data.pbr.toFixed(2)}x` : 'N/A'} sub="주가순자산비율" />
              <StatBox label="시가총액" value={data.marketCap} />
              <StatBox label="거래소" value={data.exchange} sub={data.ticker} />
            </div>
          </Card>

          {/* EPS Chart */}
          <Card>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <SLabel>분기별 EPS 추이 (최근 8분기)</SLabel>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Yahoo Finance 제공</span>
            </div>
            {hasEps ? (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={epsData} barSize={28}>
                  <XAxis dataKey="quarter" tick={{ fill: 'var(--text-muted)', fontSize: 11, fontFamily: 'var(--font-mono)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} width={50} />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                  <Bar dataKey="eps" name="EPS" radius={[4, 4, 0, 0]}>
                    {epsData.map((entry, i) => (
                      <Cell key={i} fill={entry.eps >= 0 ? (i === epsData.length - 1 ? 'var(--accent)' : 'var(--bg-hover)') : 'var(--accent-red)'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: 24 }}>📊</div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>이 종목의 분기 EPS 데이터를 가져올 수 없습니다</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>상장된 지 얼마 안 됐거나 ETF·지수 종목일 수 있습니다</div>
              </div>
            )}
          </Card>

          {/* Events + News */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <Card>
              <SLabel>주요 일정</SLabel>
              {data.upcomingEvents.map((ev, i) => (
                <div key={i} style={{
                  display: 'flex', gap: 10, padding: '8px 0',
                  borderBottom: i < data.upcomingEvents.length - 1 ? '1px solid var(--border)' : 'none',
                }}>
                  <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--accent)', minWidth: 72, paddingTop: 1 }}>{ev.date}</span>
                  <span style={{ fontSize: 12, color: 'var(--text-primary)', lineHeight: 1.5 }}>{ev.event}</span>
                </div>
              ))}
              <div style={{ marginTop: 12, padding: '10px 12px', background: 'var(--bg-hover)', borderRadius: 8, fontSize: 12, color: 'var(--text-secondary)' }}>
                📌 정확한 실적발표 일정은{' '}
                <a href={`https://finance.yahoo.com/quote/${data.ticker}/`} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  Yahoo Finance <ExternalLink size={11} />
                </a>
                {' '}에서 확인하세요.
              </div>
            </Card>

            <Card>
              <SLabel>최근 주요 뉴스</SLabel>
              {data.recentNews.length > 0 ? data.recentNews.map((n, i) => {
                const cfg = SENTIMENT[n.sentiment];
                return (
                  <div key={i} style={{
                    padding: '8px 0',
                    borderBottom: i < data.recentNews.length - 1 ? '1px solid var(--border)' : 'none',
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{n.date}</span>
                      <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 20, background: cfg.bg, color: cfg.color }}>{cfg.label}</span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-primary)', lineHeight: 1.5 }}>{n.title}</div>
                  </div>
                );
              }) : (
                <div style={{ fontSize: 13, color: 'var(--text-muted)', padding: '20px 0', textAlign: 'center' }}>뉴스 데이터 없음</div>
              )}
            </Card>
          </div>

          {/* Weekly Prediction */}
          {predDir && (
            <Card style={{
              background: data.weeklyPrediction.direction === 'up' ? 'rgba(45,212,160,0.05)' : data.weeklyPrediction.direction === 'down' ? 'rgba(255,107,107,0.05)' : 'rgba(245,166,35,0.05)',
              border: `1px solid ${data.weeklyPrediction.direction === 'up' ? 'rgba(45,212,160,0.2)' : data.weeklyPrediction.direction === 'down' ? 'rgba(255,107,107,0.2)' : 'rgba(245,166,35,0.2)'}`,
            }}>
              <SLabel>이번 주 주가 방향성 예측</SLabel>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                    <span style={{ fontSize: 28 }}>{predDir.emoji}</span>
                    <div>
                      <div style={{ fontSize: 18, fontWeight: 700, color: predDir.color }}>{predDir.text}</div>
                      <div style={{ fontSize: 13, color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)', marginTop: 2 }}>
                        레인지: {formatPrice(data.weeklyPrediction.targetLow, data.currency)} ~ {formatPrice(data.weeklyPrediction.targetHigh, data.currency)}
                      </div>
                    </div>
                  </div>
                  <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.75, maxWidth: 480 }}>
                    {data.weeklyPrediction.reasoning}
                  </p>
                </div>
                <div style={{ textAlign: 'center', flexShrink: 0 }}>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>신뢰도</div>
                  <div style={{ fontSize: 32, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>{data.weeklyPrediction.confidence}%</div>
                  <div style={{ width: 80, height: 5, background: 'var(--bg-hover)', borderRadius: 3, margin: '6px auto 0', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${data.weeklyPrediction.confidence}%`, background: predDir.color, borderRadius: 3 }} />
                  </div>
                </div>
              </div>
            </Card>
          )}

          <Card style={{ background: 'rgba(79,125,255,0.04)', border: '1px solid rgba(79,125,255,0.1)' }}>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.75 }}>
              ⚠️ 데이터 출처: Yahoo Finance (실시간). 주가 예측은 기술적 모멘텀 기반 참고 정보이며 투자 권유가 아닙니다. 모든 투자 결과의 책임은 투자자 본인에게 있습니다.
            </p>
          </Card>
        </div>
      )}

      {!data && !loading && !error && (
        <Card style={{ textAlign: 'center', padding: '50px 20px' }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>🏢</div>
          <div style={{ fontSize: 15, color: 'var(--text-secondary)', fontWeight: 500 }}>분석할 기업을 검색해보세요</div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 6 }}>삼성전자 · 현대차 · AAPL · TSLA · NVDA 등</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>✅ API 키 없이 Yahoo Finance 실시간 데이터 사용</div>
        </Card>
      )}
    </div>
  );
}
