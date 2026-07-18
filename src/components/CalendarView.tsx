'use client';
import { useState, useEffect } from 'react';
import { EconomicEvent } from '@/types';

const IMPACT_COLOR = { high: 'var(--accent-red)', medium: 'var(--accent-amber)', low: 'var(--text-muted)' };
const IMPACT_LABEL = { high: '고영향', medium: '중영향', low: '저영향' };
const FLAGS: Record<string, string> = { US: '🇺🇸', EU: '🇪🇺', KR: '🇰🇷', JP: '🇯🇵', CN: '🇨🇳', INT: '🌍' };

function Card({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 12, padding: 20, ...style }}>
      {children}
    </div>
  );
}

function SLabel({ children }: { children: React.ReactNode }) {
  return <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 14 }}>{children}</div>;
}

const fmtDate = (s: string) => {
  const d = new Date(s + 'T12:00:00');
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  return `${d.getMonth() + 1}/${d.getDate()}(${days[d.getDay()]})`;
};

export default function CalendarView() {
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const [events, setEvents] = useState<EconomicEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/events?period=${period}`)
      .then(r => r.json())
      .then(d => { setEvents(d.events || []); setLoading(false); });
  }, [period]);

  const grouped = events.reduce<Record<string, EconomicEvent[]>>((acc, e) => {
    (acc[e.date] = acc[e.date] || []).push(e); return acc;
  }, {});

  const ranked = [...events]
    .sort((a, b) => ({ high: 0, medium: 1, low: 2 }[a.impact] - { high: 0, medium: 1, low: 2 }[b.impact]))
    .slice(0, 6);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }} className="fade-up">
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.03em' }}>경제 캘린더</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>주요 경제지표 일정 및 중요도 순위</p>
        </div>
        <div style={{ display: 'flex', gap: 4, background: 'var(--bg-card)', padding: 4, borderRadius: 8, border: '1px solid var(--border)' }}>
          {(['week', 'month'] as const).map(p => (
            <button key={p} onClick={() => setPeriod(p)} style={{
              padding: '6px 16px', borderRadius: 6, border: 'none', cursor: 'pointer', fontFamily: 'var(--font-body)',
              background: period === p ? 'var(--accent)' : 'transparent',
              color: period === p ? '#fff' : 'var(--text-secondary)',
              fontSize: 13, fontWeight: period === p ? 600 : 400, transition: 'all 0.15s',
            }}>
              {p === 'week' ? '이번 주' : '이번 달'}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 16, alignItems: 'start' }}>
        {/* Event list */}
        <Card>
          <SLabel>전체 일정</SLabel>
          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton" style={{ height: 56 }} />)}
            </div>
          ) : (
            Object.entries(grouped).map(([date, evs]) => (
              <div key={date} style={{ marginBottom: 20 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', marginBottom: 6 }}>
                  {fmtDate(date)}
                </div>
                {evs.map(ev => (
                  <div key={ev.id} style={{
                    display: 'flex', alignItems: 'center', gap: 12,
                    padding: '10px 12px', borderRadius: 8, marginBottom: 4,
                    background: 'var(--bg-hover)', cursor: 'default',
                    transition: 'background 0.15s',
                  }}>
                    <div style={{ width: 3, height: 34, borderRadius: 2, background: IMPACT_COLOR[ev.impact], flexShrink: 0 }} />
                    <span style={{ fontSize: 15 }}>{FLAGS[ev.country] ?? '🌍'}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{ev.titleKo}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', marginTop: 2 }}>
                        {ev.time} KST
                        {ev.previous && ` · 이전 ${ev.previous}`}
                        {ev.forecast && ` · 예상 ${ev.forecast}`}
                      </div>
                    </div>
                    <span style={{
                      fontSize: 10, fontWeight: 700, padding: '3px 8px', borderRadius: 20, flexShrink: 0,
                      background: `${IMPACT_COLOR[ev.impact]}20`, color: IMPACT_COLOR[ev.impact],
                    }}>
                      {IMPACT_LABEL[ev.impact]}
                    </span>
                  </div>
                ))}
              </div>
            ))
          )}
        </Card>

        {/* Right panel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Card>
            <SLabel>중요도 순위</SLabel>
            {ranked.map((ev, i) => (
              <div key={ev.id} style={{ display: 'flex', gap: 12, marginBottom: 12, alignItems: 'flex-start' }}>
                <div style={{
                  width: 22, height: 22, borderRadius: '50%', flexShrink: 0, fontFamily: 'var(--font-mono)',
                  background: i < 3 ? 'var(--accent-soft)' : 'var(--bg-hover)',
                  color: i < 3 ? 'var(--accent)' : 'var(--text-muted)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700,
                }}>
                  {i + 1}
                </div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 500, lineHeight: 1.4 }}>{ev.titleKo}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                    {FLAGS[ev.country]} {fmtDate(ev.date)} {ev.time}
                  </div>
                </div>
              </div>
            ))}
          </Card>

          <Card style={{ background: 'rgba(79,125,255,0.06)', border: '1px solid rgba(79,125,255,0.18)' }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', marginBottom: 8 }}>💡 이번 주 핵심 포인트</div>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.75 }}>
              NFP와 ECB 금리결정이 이번 주 최대 변수입니다.
              ECB 인하 시 EUR 약세→달러 강세로 연결되어 국내 증시 외국인 수급에 영향을 줄 수 있습니다.
              NFP가 예상(185K)을 크게 상회하면 달러 강세 및 위험자산 매도 압력이 예상됩니다.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
