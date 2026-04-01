import { max } from 'd3-array';
import type { ComputedStateMetric, MetricKey, StateMetricRecord } from '../types';

export interface CompetitionRankMeta {
  rank: number;
  tied: boolean;
}

function compareByVotingPower(a: ComputedStateMetric, b: ComputedStateMetric) {
  if (b.votingPowerIndex !== a.votingPowerIndex) {
    return b.votingPowerIndex - a.votingPowerIndex;
  }

  return a.name.localeCompare(b.name);
}

export function computeMetrics(data: StateMetricRecord[]): ComputedStateMetric[] {
  const peoplePerEVRows = data.map((state) => ({
    ...state,
    peoplePerEV: state.population / state.electoralVotes,
  }));

  const worstPPEV = max(peoplePerEVRows, (state: { peoplePerEV: number }) => state.peoplePerEV);

  if (!worstPPEV) {
    return [];
  }

  const withIndex = peoplePerEVRows.map((state) => ({
    ...state,
    votingPowerIndex: worstPPEV / state.peoplePerEV,
    rank: 0,
  }));

  const ranked = [...withIndex].sort(compareByVotingPower);
  const ranks = new Map(ranked.map((state, index) => [state.fips, index + 1]));

  return withIndex.map((state) => ({
    ...state,
    rank: ranks.get(state.fips) ?? data.length,
  }));
}

export function getMetricValue(state: ComputedStateMetric, metric: MetricKey): number {
  if (metric === 'compareStates') {
    return state.votingPowerIndex;
  }

  return state[metric];
}

export function getMetricColorValue(state: ComputedStateMetric, metric: MetricKey): number {
  if (metric === 'votingPowerIndex' || metric === 'compareStates') {
    return state.peoplePerEV;
  }

  return getMetricValue(state, metric);
}

export function getChartValue(state: ComputedStateMetric, metric: MetricKey) {
  if (metric === 'eventsCount') {
    return state.eventsCount;
  }

  if (metric === 'spendingUSD') {
    return state.spendingUSD;
  }

  return state.peoplePerEV;
}

export function sortStatesForChart(states: ComputedStateMetric[], metric: MetricKey) {
  return [...states].sort((a, b) => {
    const valueA = getChartValue(a, metric);
    const valueB = getChartValue(b, metric);

    if (valueA !== valueB) {
      if (metric === 'votingPowerIndex' || metric === 'compareStates') {
        return valueA - valueB;
      }

      return valueB - valueA;
    }

    return a.name.localeCompare(b.name);
  });
}

export function sortStatesByRank(states: ComputedStateMetric[]) {
  return [...states].sort((a, b) => a.rank - b.rank);
}

export function buildCompetitionRankMap(
  states: ComputedStateMetric[],
  getValue: (state: ComputedStateMetric) => number,
) {
  const metaByFips = buildCompetitionRankMetaMap(states, getValue);
  return new Map([...metaByFips.entries()].map(([fips, meta]) => [fips, meta.rank]));
}

export function buildCompetitionRankMetaMap(
  states: ComputedStateMetric[],
  getValue: (state: ComputedStateMetric) => number,
) {
  const sorted = [...states].sort((a, b) => {
    const valueDifference = getValue(b) - getValue(a);

    if (valueDifference !== 0) {
      return valueDifference;
    }

    return a.name.localeCompare(b.name);
  });
  const countsByValue = new Map<number, number>();

  for (const state of sorted) {
    const value = getValue(state);
    countsByValue.set(value, (countsByValue.get(value) ?? 0) + 1);
  }

  const ranks = new Map<string, CompetitionRankMeta>();
  let currentRank = 1;
  let previousValue: number | null = null;

  for (const [index, state] of sorted.entries()) {
    const value = getValue(state);

    if (previousValue === null || value !== previousValue) {
      currentRank = index + 1;
      previousValue = value;
    }

    ranks.set(state.fips, {
      rank: currentRank,
      tied: (countsByValue.get(value) ?? 0) > 1,
    });
  }

  return ranks;
}

export function formatInteger(value: number) {
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatPeople(value: number) {
  return `${formatInteger(Math.round(value))}`;
}

export function formatIndex(value: number) {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatCurrencyPerPerson(value: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatCompactCurrency(value: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}

export function formatCompactNumber(value: number) {
  return new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}

export function getSpendingPerPerson(state: ComputedStateMetric) {
  return state.population > 0 ? state.spendingUSD / state.population : 0;
}
