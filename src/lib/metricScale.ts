import { extent, median } from 'd3-array';
import { interpolateLab } from 'd3-interpolate';
import { scaleLinear } from 'd3-scale';
import type { ComputedStateMetric, MetricKey } from '../types';
import {
  formatCurrency,
  formatIndex,
  formatInteger,
  formatPeople,
} from './metrics';

const DEFAULT_PALETTES = {
  votingPowerIndex: ['#c23622', '#f1c85b', '#1d7a46'],
  eventsCount: ['#5b4636', '#9b6a35', '#d68823', '#ffbe0b'],
  spendingUSD: ['#e8f5e8', '#74b67a', '#1f6b34'],
  compareStates: ['#e5e7eb', '#9ca3af', '#4b5563'],
} satisfies Record<MetricKey, string[]>;

const COLORBLIND_PALETTES = {
  votingPowerIndex: ['#b35806', '#e9d7bc', '#2c6cbe'],
  eventsCount: ['#5b4636', '#9b6a35', '#d68823', '#ffbe0b'],
  spendingUSD: ['#e8f5e8', '#74b67a', '#1f6b34'],
  compareStates: ['#e5e7eb', '#9ca3af', '#4b5563'],
} satisfies Record<MetricKey, string[]>;

const SPENDING_COLOR_MIDPOINT = 50_000_000;

export const METRIC_META: Record<
  MetricKey,
  {
    label: string;
    subtitle: string;
    legendMeasureLabel: string;
    legendTitle: string;
    lowLabel: string;
    highLabel: string;
    valueFormatter: (value: number) => string;
  }
> = {
  votingPowerIndex: {
    label: 'Electoral influence index',
    subtitle: 'Lower people per electoral vote means greater electoral influence',
    legendMeasureLabel: 'People per electoral vote',
    legendTitle: 'People per electoral vote',
    lowLabel: 'Higher influence',
    highLabel: 'Lower influence',
    valueFormatter: formatIndex,
  },
  eventsCount: {
    label: 'Campaign Events',
    subtitle: '2024 general election appearances',
    legendMeasureLabel: 'Presidential Campaign Events (2023-2024)',
    legendTitle: 'Campaign events',
    lowLabel: 'Fewer events',
    highLabel: 'More events',
    valueFormatter: formatInteger,
  },
  spendingUSD: {
    label: 'Campaign Spending',
    subtitle: '2023-2024 presidential disbursements by recipient state',
    legendMeasureLabel: 'Presidential Campaign Spending (2023-2024)',
    legendTitle: 'Campaign spending',
    lowLabel: 'Lower spending',
    highLabel: 'Higher spending',
    valueFormatter: formatCurrency,
  },
  compareStates: {
    label: 'Compare States',
    subtitle: 'Click two states to compare their electoral influence',
    legendMeasureLabel: 'People per electoral vote',
    legendTitle: 'People per electoral vote',
    lowLabel: 'Higher influence',
    highLabel: 'Lower influence',
    valueFormatter: formatIndex,
  },
};

interface ContinuousLegend {
  kind: 'continuous';
  gradient: string;
  minLabel: string;
  midpointLabel?: string;
  maxLabel: string;
}

export interface MetricColorScale {
  meta: (typeof METRIC_META)[MetricKey];
  getColor: (value: number) => string;
  legend: ContinuousLegend;
}

function trimTrailingZeros(formattedValue: string) {
  return formattedValue
    .replace(/(\.\d*?[1-9])0+(?=[^\d]|$)/, '$1')
    .replace(/\.0+(?=[^\d]|$)/, '');
}

function formatLegendTick(metric: MetricKey, value: number) {
  if (metric === 'spendingUSD') {
    return trimTrailingZeros(
      new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        notation: 'compact',
        minimumFractionDigits: 0,
        maximumFractionDigits: 1,
      }).format(value),
    );
  }

  return formatInteger(Math.round(value));
}

function buildGradient(palette: string[]) {
  return `linear-gradient(90deg, ${palette
    .map((color, index) => `${color} ${(index / (palette.length - 1)) * 100}%`)
    .join(', ')})`;
}

function buildThreeStopGradient(palette: string[]) {
  return `linear-gradient(90deg, ${palette[0]} 0%, ${palette[1]} 50%, ${palette[2]} 100%)`;
}

function buildMultiStopScale(palette: string[], minValue: number, maxValue: number) {
  if (minValue === maxValue) {
    return {
      getColor: () => palette[palette.length - 1],
    };
  }

  const domain = palette.map(
    (_, index) => minValue + ((maxValue - minValue) * index) / (palette.length - 1),
  );
  const scale = scaleLinear<string>().domain(domain).range(palette).interpolate(interpolateLab).clamp(true);

  return {
    getColor: (value: number) => scale(value),
  };
}

function buildElectoralInfluenceScale(
  states: ComputedStateMetric[],
  useAccessiblePalette: boolean,
): Omit<MetricColorScale, 'meta'> {
  const basePalette = useAccessiblePalette
    ? COLORBLIND_PALETTES.votingPowerIndex
    : DEFAULT_PALETTES.votingPowerIndex;
  const palette = [...basePalette].reverse();
  const peoplePerEVValues = states.map((state) => state.peoplePerEV);
  const [minValue = 0, maxValue = 0] = extent(peoplePerEVValues);
  const medianValue = median(peoplePerEVValues) ?? minValue;
  const domain =
    minValue === maxValue ? [minValue - 1, minValue, maxValue + 1] : [minValue, medianValue, maxValue];
  const scale = scaleLinear<string>().domain(domain).range(palette).interpolate(interpolateLab).clamp(true);

  return {
    getColor: (value) => scale(value),
    legend: {
      kind: 'continuous',
      gradient: buildThreeStopGradient(palette),
      minLabel: formatPeople(minValue),
      midpointLabel: minValue === maxValue ? undefined : formatPeople(medianValue),
      maxLabel: formatPeople(maxValue),
    },
  };
}

function buildEventsScale(
  numericValues: number[],
  metric: 'eventsCount',
  useAccessiblePalette: boolean,
): Omit<MetricColorScale, 'meta'> {
  const palette = useAccessiblePalette ? COLORBLIND_PALETTES[metric] : DEFAULT_PALETTES[metric];
  const [observedMinValue = 0, maxValue = 0] = extent(numericValues);
  const minValue = Math.min(0, observedMinValue);
  const midpointValue = minValue + (maxValue - minValue) / 2;
  const scale = buildMultiStopScale(palette, minValue, maxValue);

  return {
    getColor: scale.getColor,
    legend: {
      kind: 'continuous',
      gradient: buildGradient(palette),
      minLabel: formatLegendTick(metric, minValue),
      midpointLabel: minValue === maxValue ? undefined : formatLegendTick(metric, midpointValue),
      maxLabel: formatLegendTick(metric, maxValue),
    },
  };
}

function buildSpendingScale(
  numericValues: number[],
  metric: 'spendingUSD',
  useAccessiblePalette: boolean,
): Omit<MetricColorScale, 'meta'> {
  const palette = useAccessiblePalette ? COLORBLIND_PALETTES[metric] : DEFAULT_PALETTES[metric];
  const [observedMinValue = 0, maxValue = 0] = extent(numericValues);
  const minValue = Math.min(0, observedMinValue);

  if (minValue === maxValue) {
    return {
      getColor: () => palette[palette.length - 1],
      legend: {
        kind: 'continuous',
        gradient: buildGradient(palette),
        minLabel: formatLegendTick(metric, minValue),
        maxLabel: formatLegendTick(metric, maxValue),
      },
    };
  }

  const midpointDomain =
    SPENDING_COLOR_MIDPOINT > minValue && SPENDING_COLOR_MIDPOINT < maxValue
      ? SPENDING_COLOR_MIDPOINT
      : minValue + (maxValue - minValue) / 2;
  const scale = scaleLinear<string>()
    .domain([minValue, midpointDomain, maxValue])
    .range(palette)
    .interpolate(interpolateLab)
    .clamp(true);

  return {
    getColor: (value) => scale(value),
    legend: {
      kind: 'continuous',
      gradient: buildThreeStopGradient(palette),
      minLabel: formatLegendTick(metric, minValue),
      midpointLabel: formatLegendTick(metric, midpointDomain),
      maxLabel: formatLegendTick(metric, maxValue),
    },
  };
}

function buildCompareStatesScale(
  states: ComputedStateMetric[],
  useAccessiblePalette: boolean,
): Omit<MetricColorScale, 'meta'> {
  const palette = useAccessiblePalette
    ? COLORBLIND_PALETTES.compareStates
    : DEFAULT_PALETTES.compareStates;
  const peoplePerEVValues = states.map((state) => state.peoplePerEV);
  const [minValue = 0, maxValue = 0] = extent(peoplePerEVValues);
  const medianValue = median(peoplePerEVValues) ?? minValue;
  const domain =
    minValue === maxValue ? [minValue - 1, minValue, maxValue + 1] : [minValue, medianValue, maxValue];
  const scale = scaleLinear<string>().domain(domain).range(palette).interpolate(interpolateLab).clamp(true);

  return {
    getColor: (value) => scale(value),
    legend: {
      kind: 'continuous',
      gradient: buildThreeStopGradient(palette),
      minLabel: formatPeople(minValue),
      midpointLabel: minValue === maxValue ? undefined : formatPeople(medianValue),
      maxLabel: formatPeople(maxValue),
    },
  };
}

export function buildMetricColorScale(
  states: ComputedStateMetric[],
  metric: MetricKey,
  useAccessiblePalette = true,
): MetricColorScale {
  const shared =
    metric === 'votingPowerIndex'
      ? buildElectoralInfluenceScale(states, useAccessiblePalette)
      : metric === 'eventsCount'
        ? buildEventsScale(states.map((state) => state.eventsCount), metric, useAccessiblePalette)
        : metric === 'spendingUSD'
          ? buildSpendingScale(states.map((state) => state.spendingUSD), metric, useAccessiblePalette)
          : buildCompareStatesScale(states, useAccessiblePalette);

  return {
    ...shared,
    meta: METRIC_META[metric],
  };
}
