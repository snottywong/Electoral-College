import type { MetricKey } from '../types';

const VALID_METRICS = new Set<MetricKey>(['votingPowerIndex', 'eventsCount', 'spendingUSD', 'compareStates']);

export interface ParsedUrlState {
  compareStateAFips: string | null;
  compareStateBFips: string | null;
  metric: MetricKey | null;
  selectedStateFips: string | null;
}

export function parseUrlState(
  search: string,
  fipsByAbbreviation: Map<string, string>,
): ParsedUrlState {
  const params = new URLSearchParams(search);
  const metricParam = params.get('metric');
  const selectedParam = params.get('state');
  const compareAParam = params.get('compareA');
  const compareBParam = params.get('compareB');

  return {
    metric: metricParam && VALID_METRICS.has(metricParam as MetricKey) ? (metricParam as MetricKey) : null,
    selectedStateFips: selectedParam ? fipsByAbbreviation.get(selectedParam.toUpperCase()) ?? null : null,
    compareStateAFips: compareAParam ? fipsByAbbreviation.get(compareAParam.toUpperCase()) ?? null : null,
    compareStateBFips: compareBParam ? fipsByAbbreviation.get(compareBParam.toUpperCase()) ?? null : null,
  };
}

export function buildShareQueryString(
  metric: MetricKey,
  selectedStateFips: string | null,
  compareStateAFips: string | null,
  compareStateBFips: string | null,
  abbreviationByFips: Map<string, string>,
) {
  const params = new URLSearchParams();

  params.set('metric', metric);

  if (selectedStateFips) {
    params.set('state', abbreviationByFips.get(selectedStateFips) ?? selectedStateFips);
  }

  if (compareStateAFips) {
    params.set('compareA', abbreviationByFips.get(compareStateAFips) ?? compareStateAFips);
  }

  if (compareStateBFips) {
    params.set('compareB', abbreviationByFips.get(compareStateBFips) ?? compareStateBFips);
  }

  return params.toString();
}
