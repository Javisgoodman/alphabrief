'use client';
import { useState, useEffect } from 'react';
import { FxPrediction, OilPrediction } from '@/types';

function Card({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 12, padding: 20, ...style }}>{children}</div>;
}
function SLabel({ children }: { children: React.ReactNode }) {
  return <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 14 }}>{children}</div>;
}
function ConfBar({ v, color = 'var(--accent)' }: { v: number; color?: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ flex: 1, height: 5, background: 'var(--bg-hover)', borderRadius: 3, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${v}%`, background: color, borderRadius: 3, transition: 'width 1s ease' }} />
      </div>
      <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)', minWidth: 30 }}>{v}%</span>
    </div>
  );
}
function DirBadge({ d }: { d: 'up' | 'down' | 'neutral' }) {
  const c = { up: { icon: '↑', color: 'var(--accent-green)', bg: 'rgba(45,212,160,0.12)', label: '상승' }, down: { icon: '↓', color: 'var(--accent-red)', bg: 'rgba(255,107,107,0.12)', label: '하락' }, neutral: { icon: '→', color: 'var(--accent-amber)', bg: 'rgba(245,166,35,0.12)', label: '횡보' } }[d];
  return <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 20, background: c.bg, color: c.color }}>{c.icon} {c.label}</span>;
}

export default function MacroView() {
  const [data, setData] = useState<{ fx: FxPrediction[]; oil: OilPrediction; updatedAt: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/macro').then(r => r.json()).then(d => { setData(d); setLoading(false); });
  }, []);

  if (loading) return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
      {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton" style={{ height: 180, borderRadius: 12 }} />)}
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }} className="fade-up">
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.03em' }}>환율 & 원유 예측</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
          주간 레인지 AI 예측 · 업데이트: {data?.updatedAt ? new Date(data.updatedAt).toLocaleString('ko-KR') : '-'}
        </p>
      </div>

      {/* FX */}
      <div>
        <SLabel>환율 주간 예측</SLabel>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
          {data?.fx.map(fx => (
            <Card key={fx.pair}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                <div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>{fx.pair}</div>
                  <div style={{ fontSize: 26, fontWeight: 700, fontFamily: 'var(--font-mono)', letterSpacing: '-0.02em', marginTop: 2 }}>
                    {fx.current.toLocaleString()}
                  </div>
                </div>
                <DirBadge d={fx.direction} />
              </div>

              {/* Range slider visual */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', minWidth: 50, textAlign: 'right' }}>{fx.low.toLocaleString()}</span>
                <div style={{ flex: 1, height: 4, background: 'var(--bg-hover)', borderRadius: 2, position: 'relative' }}>
                  <div style={{ position: 'absolute', height: '100%', borderRadius: 2, background: 'linear-gradient(90deg, var(--accent-green), var(--accent-red))', width: '100%' }} />
                  <div style={{
                    position: 'absolute', top: -5, width: 14, height: 14, borderRadius: '50%',
                    background: 'var(--accent)', border: '2px solid var(--bg-card)',
                    left: `${((fx.current - fx.low) / (fx.high - fx.low)) * 100}%`,
                    transform: 'translateX(-50%)', transition: 'left 0.5s ease',
                  }} />
                </div>
                <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', minWidth: 50 }}>{fx.high.toLocaleString()}</span>
              </div>

              <p style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: 10 }}>{fx.reason}</p>
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>예측 신뢰도</div>
                <ConfBar v={fx.confidence} color={fx.direction === 'up' ? 'var(--accent-red)' : fx.direction === 'down' ? 'var(--accent-green)' : 'var(--accent-amber)'} />
              </div>
            </Card>
          ))}
        </div>
      </div>

      {/* Oil */}
      {data?.oil && (
        <div>
          <SLabel>WTI 원유 주간 예측</SLabel>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Card>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                <div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>WTI Crude Oil</div>
                  <div style={{ fontSize: 34, fontWeight: 700, fontFamily: 'var(--font-mono)', marginTop: 4 }}>${data.oil.current}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)', marginTop: 2 }}>
                    레인지 ${data.oil.low} ~ ${data.oil.high}
                  </div>
                </div>
                <DirBadge d={data.oil.direction} />
              </div>
              <div style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>예측 신뢰도</div>
                <ConfBar v={data.oil.confidence} color="var(--accent-amber)" />
              </div>
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.06em' }}>핵심 이벤트</div>
                {data.oil.keyEvents.map((ev, i) => (
                  <div key={i} style={{ fontSize: 12, color: 'var(--text-secondary)', padding: '5px 0', borderBottom: i < data.oil.keyEvents.length - 1 ? '1px solid var(--border)' : 'none' }}>
                    📌 {ev}
                  </div>
                ))}
              </div>
            </Card>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <Card style={{ background: 'rgba(45,212,160,0.05)', border: '1px solid rgba(45,212,160,0.18)' }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-green)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.06em' }}>↑ 상방 요인</div>
                {data.oil.bullFactors.map((f, i) => (
                  <div key={i} style={{ fontSize: 12, color: 'var(--text-secondary)', padding: '4px 0', lineHeight: 1.6 }}>• {f}</div>
                ))}
              </Card>
              <Card style={{ background: 'rgba(255,107,107,0.05)', border: '1px solid rgba(255,107,107,0.18)' }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-red)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.06em' }}>↓ 하방 요인</div>
                {data.oil.bearFactors.map((f, i) => (
                  <div key={i} style={{ fontSize: 12, color: 'var(--text-secondary)', padding: '4px 0', lineHeight: 1.6 }}>• {f}</div>
                ))}
              </Card>
            </div>
          </div>
        </div>
      )}

      <Card style={{ background: 'rgba(79,125,255,0.04)', border: '1px solid rgba(79,125,255,0.12)' }}>
        <p style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.75 }}>
          ⚠️ 본 예측은 AI 분석 기반 참고자료로, 실제 투자 결정의 근거로 사용해서는 안 됩니다. 환율 및 원자재 가격은 예기치 못한 뉴스·정책 변화에 의해 급변할 수 있습니다.
        </p>
      </Card>
    </div>
  );
}
