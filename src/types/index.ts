export interface EconomicEvent {
  id: string; date: string; time: string;
  titleKo: string; title: string;
  impact: 'high' | 'medium' | 'low';
  country: string; previous?: string; forecast?: string;
  actual?: string;      // 이미 발표된 지표의 실제 결과치 (미발표 시 undefined)
  released?: boolean;   // 발표 시각이 지났는지 여부
}
export interface FxPrediction {
  pair: string; current: number; low: number; high: number;
  direction: 'up' | 'down' | 'neutral'; confidence: number; reason: string;
}
export interface OilPrediction {
  current: number; low: number; high: number;
  direction: 'up' | 'down' | 'neutral'; confidence: number;
  bullFactors: string[]; bearFactors: string[]; keyEvents: string[];
}
