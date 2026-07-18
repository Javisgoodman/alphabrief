'use client';
import { useState } from 'react';
import { Calendar, TrendingUp, Building2, MessageSquare, ChevronLeft, ChevronRight, Zap } from 'lucide-react';

interface Props { activeTab: string; onTabChange: (t: string) => void; }

const NAV = [
  { id: 'calendar', Icon: Calendar,       label: '경제 캘린더' },
  { id: 'macro',    Icon: TrendingUp,     label: '환율 / 원유' },
  { id: 'company',  Icon: Building2,      label: '기업 분석' },
  { id: 'chat',     Icon: MessageSquare,  label: 'AI 어시스턴트' },
];

export default function Sidebar({ activeTab, onTabChange }: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const w = collapsed ? 64 : 220;

  return (
    <aside style={{
      width: w, minHeight: '100vh', background: 'var(--bg-card)',
      borderRight: '1px solid var(--border)', display: 'flex',
      flexDirection: 'column', padding: '20px 0',
      transition: 'width 0.25s ease', flexShrink: 0, position: 'relative',
    }}>
      {/* Logo */}
      <div style={{
        padding: collapsed ? '0 0 20px' : '0 18px 20px',
        marginBottom: '8px', borderBottom: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', justifyContent: collapsed ? 'center' : 'flex-start', gap: 8,
      }}>
        <Zap size={18} color="var(--accent)" strokeWidth={2.5} />
        {!collapsed && (
          <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: '-0.03em' }}>
            <span style={{ color: 'var(--accent)' }}>Alpha</span>Brief
          </span>
        )}
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: '8px' }}>
        {NAV.map(({ id, Icon, label }) => {
          const active = activeTab === id;
          return (
            <button key={id} onClick={() => onTabChange(id)} style={{
              width: '100%', display: 'flex', alignItems: 'center',
              gap: 10, padding: collapsed ? '10px 0' : '10px 12px',
              justifyContent: collapsed ? 'center' : 'flex-start',
              borderRadius: 8, border: 'none', cursor: 'pointer',
              marginBottom: 2,
              background: active ? 'var(--accent-soft)' : 'transparent',
              color: active ? 'var(--accent)' : 'var(--text-secondary)',
              fontSize: 13, fontWeight: active ? 600 : 400,
              fontFamily: 'var(--font-body)', transition: 'all 0.15s',
            }}>
              <Icon size={16} strokeWidth={active ? 2.5 : 2} />
              {!collapsed && <span>{label}</span>}
            </button>
          );
        })}
      </nav>

      {/* Collapse toggle */}
      <button onClick={() => setCollapsed(c => !c)} style={{
        margin: '0 8px', padding: '8px', borderRadius: 8,
        border: '1px solid var(--border)', background: 'transparent',
        color: 'var(--text-muted)', cursor: 'pointer', display: 'flex',
        alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s',
      }}>
        {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        {!collapsed && <span style={{ fontSize: 12, marginLeft: 6, fontFamily: 'var(--font-body)' }}>접기</span>}
      </button>
    </aside>
  );
}
