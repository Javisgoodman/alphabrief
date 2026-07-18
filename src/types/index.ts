export interface EconomicEvent {
  id: string;
  date: string;
  time: string;
  titleKo: string;
  title: string;
  impact: 'high' | 'medium' | 'low';
  country: string;
  previous?: string;
  forecast?: string;
}

export interface FxPrediction {
  pair: string;
  current: number;
  low: number;
  high: number;
  direction: 'up' | 'down' | 'neutral';
  confidence: number;
  reason: string;
}

export interface OilPrediction {
  current: number;
  low: number;
  high: number;
  direction: 'up' | 'down' | 'neutral';
  confidence: number;
  bullFactors: string[];
  bearFactors: string[];
  keyEvents: string[];
}

export interface QuarterlyResult {
  quarter: string;
  revenue: number;
  operatingProfit: number;
  netIncome: number;
  eps: number;
  revenueGrowth?: number;
}

export interface CompanyAnalysis {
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
}
