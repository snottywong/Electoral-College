export type MetricKey = 'votingPowerIndex' | 'eventsCount' | 'spendingUSD' | 'compareStates';

export interface StateMetricRecord {
  fips: string;
  abbreviation: string;
  name: string;
  population: number;
  populationYear?: number;
  populationSourceLabel?: string;
  electoralVotes: number;
  eventsCount: number;
  eventsSourceLabel?: string;
  spendingUSD: number;
  spendingSourceLabel?: string;
}

export interface ComputedStateMetric extends StateMetricRecord {
  peoplePerEV: number;
  votingPowerIndex: number;
  rank: number;
}

export interface TooltipState {
  state: ComputedStateMetric;
  x: number;
  y: number;
}
