import { NextRequest, NextResponse } from 'next/server';
import { getWeeklyEvents, getMonthlyEvents } from '@/lib/mock-data';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const period = searchParams.get('period') || 'week';
  const events = period === 'month' ? getMonthlyEvents() : getWeeklyEvents();
  return NextResponse.json({ events });
}
