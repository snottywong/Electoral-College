import { Fragment, useEffect, useMemo } from 'react';
import { FloatingPortal, flip, offset, shift, useFloating } from '@floating-ui/react';
import type { VirtualElement } from '@floating-ui/react';
import { METRIC_META } from '../lib/metricScale';
import {
  type CompetitionRankMeta,
  formatCurrency,
  formatCurrencyPerPerson,
  formatIndex,
  formatInteger,
  formatPeople,
  getSpendingPerPerson,
} from '../lib/metrics';
import type { MetricKey, TooltipState } from '../types';

interface TooltipProps {
  activeMetric: MetricKey;
  eventRankMetaByFips?: Map<string, CompetitionRankMeta>;
  tooltip: TooltipState | null;
}

function createVirtualReference(x: number, y: number): VirtualElement {
  return {
    getBoundingClientRect() {
      return {
        x,
        y,
        top: y,
        left: x,
        right: x,
        bottom: y,
        width: 0,
        height: 0,
        toJSON() {
          return {};
        },
      } as DOMRect;
    },
  };
}

export function Tooltip({ activeMetric, eventRankMetaByFips, tooltip }: TooltipProps) {
  const virtualReference = useMemo(
    () => (tooltip ? createVirtualReference(tooltip.x, tooltip.y) : null),
    [tooltip],
  );
  const { refs, floatingStyles, update } = useFloating({
    open: tooltip !== null,
    placement: 'top',
    middleware: [offset(14), flip({ padding: 12 }), shift({ padding: 12 })],
  });

  useEffect(() => {
    if (!virtualReference) {
      return;
    }

    refs.setPositionReference(virtualReference);
    void update();
  }, [refs, update, virtualReference]);

  if (!tooltip) {
    return null;
  }

  const eventRankMeta = eventRankMetaByFips?.get(tooltip.state.fips);
  const eventRankLabel = eventRankMeta
    ? `#${eventRankMeta.rank}${eventRankMeta.tied ? ' (tied)' : ''}`
    : null;

  const rows =
    activeMetric === 'votingPowerIndex'
      ? [
          { label: 'Population', value: formatInteger(tooltip.state.population) },
          { label: 'Electoral votes', value: formatInteger(tooltip.state.electoralVotes) },
          { label: 'People per electoral vote', value: formatPeople(tooltip.state.peoplePerEV) },
          { label: 'Electoral influence index', value: formatIndex(tooltip.state.votingPowerIndex) },
        ]
      : activeMetric === 'eventsCount'
        ? [
            { label: 'Campaign events', value: formatInteger(tooltip.state.eventsCount) },
            ...(eventRankLabel
              ? [{ label: 'Campaign Events Rank', value: eventRankLabel }]
              : []),
          ]
        : [
            { label: 'Campaign spending', value: formatCurrency(tooltip.state.spendingUSD) },
            {
              label: 'Campaign spending per person',
              value: formatCurrencyPerPerson(getSpendingPerPerson(tooltip.state)),
            },
          ];

  return (
    <FloatingPortal>
      <div
        ref={refs.setFloating}
        className="pointer-events-none z-50 w-72 rounded-3xl border border-slate-300/95 bg-[rgba(255,255,255,0.998)] p-4 text-sm shadow-[0_28px_72px_rgba(15,23,42,0.26)] backdrop-blur-2xl"
        style={floatingStyles}
      >
        <div className="mb-3 border-b border-slate-200/80 pb-3">
          <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
            {METRIC_META[activeMetric].label}
          </div>
          <div className="mt-1 text-base font-semibold text-slate-950">{tooltip.state.name}</div>
        </div>
        <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-slate-600">
          {rows.map((row) => (
            <Fragment key={row.label}>
              <span className="font-medium text-slate-500">{row.label}</span>
              <span className="text-right font-semibold text-slate-900">{row.value}</span>
            </Fragment>
          ))}
        </div>
      </div>
    </FloatingPortal>
  );
}
