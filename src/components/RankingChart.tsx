import { max } from 'd3-array';
import { scaleBand, scaleLinear } from 'd3-scale';
import { useMemo, useState } from 'react';
import type { FocusEvent, KeyboardEvent, MouseEvent } from 'react';
import type { ComputedStateMetric, MetricKey } from '../types';
import {
  type CompetitionRankMeta,
  formatCompactCurrency,
  formatCompactNumber,
  formatInteger,
  formatPeople,
  getSpendingPerPerson,
  sortStatesForChart,
} from '../lib/metrics';
import { MapTooltip, type MapTooltipData } from './MapTooltip';

interface RankingChartProps {
  activeMetric: MetricKey;
  eventRankMetaByFips: Map<string, CompetitionRankMeta>;
  highlightedStateFips: string[];
  highlightColorsByFips: Record<string, string>;
  states: ComputedStateMetric[];
  onSelectState: (fips: string) => void;
}

const CHART_WIDTH = 960;
const CHART_HEIGHT = 220;
const MARGIN = { top: 24, right: 18, bottom: 42, left: 68 };
const CHART_PPEV_TOP = 190_000;
const CHART_PPEV_BOTTOM = 800_000;
const CHART_TICKS = [CHART_PPEV_TOP, 500_000, CHART_PPEV_BOTTOM];
const AXIS_LABEL_CENTER_Y = ((CHART_HEIGHT - MARGIN.bottom) + MARGIN.top) / 2 + 8;
const DEFAULT_BAR_FILL = '#52525b';

function formatAxisPeople(value: number) {
  return `${Math.round(value / 1_000)}k`;
}

export function RankingChart({
  activeMetric,
  eventRankMetaByFips,
  highlightedStateFips,
  highlightColorsByFips,
  states,
  onSelectState,
}: RankingChartProps) {
  const [tooltip, setTooltip] = useState<MapTooltipData | null>(null);
  const sortedStates = useMemo(() => sortStatesForChart(states, activeMetric), [activeMetric, states]);
  const highlightedFips = useMemo(() => new Set(highlightedStateFips), [highlightedStateFips]);
  const chartConfig = useMemo(() => {
    if (activeMetric === 'eventsCount') {
      const rawMax = max(states, (state) => state.eventsCount) ?? 0;
      const domainMax = Math.max(1, rawMax);
      const scale = scaleLinear()
        .domain([0, domainMax])
        .range([CHART_HEIGHT - MARGIN.bottom, MARGIN.top])
        .nice(3)
        .clamp(true);

      return {
        ariaLabel: 'Campaign events vertical bar chart sorted from highest to lowest',
        axisLabel: 'Campaign events',
        baselineValue: 0,
        clampValue: (value: number) => Math.max(0, Math.min(scale.domain()[1], value)),
        labelValue: (state: ComputedStateMetric) => formatInteger(state.eventsCount),
        summaryValue: (state: ComputedStateMetric) => formatInteger(state.eventsCount),
        tickLabel: (value: number) => formatCompactNumber(value),
        ticks: scale.ticks(3),
        title: 'Campaign events',
        tooltipMetric: 'eventsCount' as MetricKey,
        value: (state: ComputedStateMetric) => state.eventsCount,
        yScale: scale,
      };
    }

    if (activeMetric === 'spendingUSD') {
      const rawMax = max(states, (state) => state.spendingUSD) ?? 0;
      const domainMax = Math.max(1, rawMax);
      const scale = scaleLinear()
        .domain([0, domainMax])
        .range([CHART_HEIGHT - MARGIN.bottom, MARGIN.top])
        .nice(3)
        .clamp(true);

      return {
        ariaLabel: 'Campaign spending vertical bar chart sorted from highest to lowest',
        axisLabel: 'Campaign spending',
        baselineValue: 0,
        clampValue: (value: number) => Math.max(0, Math.min(scale.domain()[1], value)),
        labelValue: (state: ComputedStateMetric) => formatCompactCurrency(state.spendingUSD),
        summaryValue: (state: ComputedStateMetric) => formatCompactCurrency(state.spendingUSD),
        tickLabel: (value: number) => formatCompactCurrency(value),
        ticks: scale.ticks(3),
        title: 'Campaign spending',
        tooltipMetric: 'spendingUSD' as MetricKey,
        value: (state: ComputedStateMetric) => state.spendingUSD,
        yScale: scale,
      };
    }

    const scale = scaleLinear()
      .domain([CHART_PPEV_BOTTOM, CHART_PPEV_TOP])
      .range([CHART_HEIGHT - MARGIN.bottom, MARGIN.top])
      .clamp(true);

    return {
      ariaLabel: 'People per electoral vote vertical bar chart sorted from highest to lowest electoral influence',
      axisLabel: 'People per electoral vote',
      baselineValue: CHART_PPEV_BOTTOM,
      clampValue: (value: number) => Math.max(CHART_PPEV_TOP, Math.min(CHART_PPEV_BOTTOM, value)),
      labelValue: (state: ComputedStateMetric) => formatAxisPeople(state.peoplePerEV),
      summaryValue: (state: ComputedStateMetric) => formatPeople(state.peoplePerEV),
      tickLabel: (value: number) => formatAxisPeople(value),
      ticks: CHART_TICKS,
      title: 'People per electoral vote',
      tooltipMetric: 'votingPowerIndex' as MetricKey,
      value: (state: ComputedStateMetric) => state.peoplePerEV,
      yScale: scale,
    };
  }, [activeMetric, states]);
  const xScale = useMemo(
    () =>
      scaleBand()
        .domain(sortedStates.map((state) => state.fips))
        .range([MARGIN.left, CHART_WIDTH - MARGIN.right])
        .paddingInner(0.16)
        .paddingOuter(0.04),
    [sortedStates],
  );
  const highlightedStates = useMemo(
    () => sortedStates.filter((state) => highlightedFips.has(state.fips)),
    [highlightedFips, sortedStates],
  );
  const baselineY = chartConfig.yScale(chartConfig.baselineValue);

  function showTooltip(
    event: MouseEvent<SVGGElement> | FocusEvent<SVGGElement>,
    state: ComputedStateMetric,
  ) {
    const color = highlightColorsByFips[state.fips] ?? DEFAULT_BAR_FILL;
    const rankMeta = eventRankMetaByFips.get(state.fips);
    const eventRankLabel = rankMeta ? `#${rankMeta.rank}${rankMeta.tied ? ' (tied)' : ''}` : null;

    if ('clientX' in event) {
      setTooltip({
        color,
        electoralVotes: state.electoralVotes,
        eventRankLabel,
        eventsCount: state.eventsCount,
        peoplePerEV: state.peoplePerEV,
        population: state.population,
        spendingPerPerson: getSpendingPerPerson(state),
        spendingUSD: state.spendingUSD,
        stateName: state.name,
        x: event.clientX,
        y: event.clientY,
      });
      return;
    }

    const bounds = event.currentTarget.getBoundingClientRect();
    setTooltip({
      color,
      electoralVotes: state.electoralVotes,
      eventRankLabel,
      eventsCount: state.eventsCount,
      peoplePerEV: state.peoplePerEV,
      population: state.population,
      spendingPerPerson: getSpendingPerPerson(state),
      spendingUSD: state.spendingUSD,
      stateName: state.name,
      x: bounds.left + bounds.width / 2,
      y: bounds.top,
    });
  }

  return (
    <div className="rounded-[28px] border border-emerald-950/10 bg-white/88 p-4 shadow-glow backdrop-blur">
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700">
            Ranking chart
          </div>
          <h3 className="mt-1 text-xl font-semibold text-slate-950">{chartConfig.title}</h3>
        </div>
        {highlightedStates.length > 0 ? (
          <div className="text-sm text-slate-600">
            Highlighted:{' '}
            <span className="font-semibold text-slate-900">
              {highlightedStates
                .map((state) => `${state.name} (${chartConfig.summaryValue(state)})`)
                .join(' and ')}
            </span>
          </div>
        ) : null}
      </div>

      <div className="mt-3 overflow-x-auto">
        <svg
          className="min-w-[860px]"
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          role="img"
          aria-label={chartConfig.ariaLabel}
        >
          {chartConfig.ticks.map((tick: number) => (
            <g key={tick} transform={`translate(0, ${chartConfig.yScale(tick)})`}>
              <line
                x1={MARGIN.left}
                x2={CHART_WIDTH - MARGIN.right}
                stroke="rgba(148, 163, 184, 0.24)"
                strokeDasharray="4 6"
              />
              <text x={MARGIN.left - 10} y={4} textAnchor="end" fontSize="10" fill="#64748b">
                {chartConfig.tickLabel(tick)}
              </text>
            </g>
          ))}

          <line
            x1={MARGIN.left}
            x2={CHART_WIDTH - MARGIN.right}
            y1={baselineY}
            y2={baselineY}
            stroke="#94a3b8"
            strokeWidth="1"
          />

          <text
            x={18}
            y={AXIS_LABEL_CENTER_Y}
            transform={`rotate(-90 18 ${AXIS_LABEL_CENTER_Y})`}
            fontSize="10"
            fontWeight={600}
            fill="#475569"
            textAnchor="middle"
            dominantBaseline="middle"
            style={{ fontKerning: 'none', letterSpacing: '0.02em' }}
          >
            {chartConfig.axisLabel}
          </text>

          {sortedStates.map((state) => {
            const x = xScale(state.fips) ?? 0;
            const barWidth = Math.max(6, xScale.bandwidth());
            const chartValue = chartConfig.value(state);
            const plottedValue = chartConfig.clampValue(chartValue);
            const barY = chartConfig.yScale(plottedValue);
            const barHeight = Math.max(2, baselineY - barY);
            const highlighted = highlightedFips.has(state.fips);
            return (
              <g
                key={state.fips}
                onMouseDown={(event: MouseEvent<SVGGElement>) => {
                  event.preventDefault();
                }}
                onClick={() => onSelectState(state.fips)}
                onMouseEnter={(event) => showTooltip(event, state)}
                onMouseMove={(event) => showTooltip(event, state)}
                onMouseLeave={() => setTooltip(null)}
                className="cursor-pointer focus:outline-none"
                role="button"
                tabIndex={0}
                aria-label={`${state.name}, ${chartConfig.axisLabel.toLowerCase()} ${chartConfig.summaryValue(state)}`}
                onFocus={(event) => showTooltip(event, state)}
                onBlur={() => setTooltip(null)}
                onKeyDown={(event: KeyboardEvent<SVGGElement>) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onSelectState(state.fips);
                  }
                }}
              >
                <rect
                  x={x}
                  y={barY}
                  width={barWidth}
                  height={barHeight}
                  rx={3}
                  ry={3}
                  fill={highlighted ? highlightColorsByFips[state.fips] ?? '#1d4ed8' : DEFAULT_BAR_FILL}
                  opacity={highlighted ? 1 : 0.82}
                />
                {highlighted ? (
                  <text
                    x={x + (barWidth / 2)}
                    y={Math.max(MARGIN.top + 8, barY - 6)}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight={700}
                    fill="#0f172a"
                  >
                    {state.abbreviation} {chartConfig.labelValue(state)}
                  </text>
                ) : null}

                <text
                  x={x + (barWidth / 2)}
                  y={CHART_HEIGHT - MARGIN.bottom + 14}
                  textAnchor="middle"
                  fontSize="7.5"
                  fontWeight={highlighted ? 700 : 500}
                  fill={highlighted ? '#0f172a' : '#64748b'}
                >
                  {state.abbreviation}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <MapTooltip activeMetric={chartConfig.tooltipMetric} tooltip={tooltip} />
    </div>
  );
}
