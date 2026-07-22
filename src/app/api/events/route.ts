import { NextRequest, NextResponse } from 'next/server';
import { getWeeklyEvents, getMonthlyEvents } from '@/lib/mock-data';

export async function GET(req: NextRequest) {
  const period = new URL(req.url).searchParams.get('period') || 'week';
  return NextResponse.json({
    events: period === 'month' ? getMonthlyEvents() : getWeeklyEvents(),
  });
}
