'use client';
import { useState } from 'react';
import Sidebar from '@/components/Sidebar';
import CalendarView from '@/components/CalendarView';
import MacroView from '@/components/MacroView';
import CompanyView from '@/components/CompanyView';
import ChatView from '@/components/ChatView';

export default function Home() {
  const [activeTab, setActiveTab] = useState('calendar');

  const views: Record<string, React.ReactNode> = {
    calendar: <CalendarView />,
    macro:    <MacroView />,
    company:  <CompanyView />,
    chat:     <ChatView />,
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <Sidebar activeTab={activeTab} onTabChange={setActiveTab} />
      <main style={{ flex: 1, overflowY: 'auto', padding: '28px 32px', minWidth: 0 }}>
        {views[activeTab]}
      </main>
    </div>
  );
}
