export interface EconomicEvent {
  id: string; date: string; time: string;
  titleKo: string; title: string;
  impact: 'high' | 'medium' | 'low';
  country: string; previous?: string; forecast?: string;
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
