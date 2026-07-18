import { NextResponse } from 'next/server';
import { getFxPredictions, getOilPrediction } from '@/lib/mock-data';

export async function GET() {
  return NextResponse.json({
    fx: getFxPredictions(),
    oil: getOilPrediction(),
    updatedAt: new Date().toISOString(),
  });
}
