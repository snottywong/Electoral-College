import { useEffect, useMemo } from 'react';
import { FloatingPortal, flip, offset, shift, useFloating } from '@floating-ui/react';
import type { VirtualElement } from '@floating-ui/react';
import {
  formatCompactCurrency,
  formatCompactNumber,
  formatCurrencyPerPerson,
  formatInteger,
  formatPeople,
} from '../lib/metrics';
import type { MetricKey } from '../types';

export interface MapTooltipData {
  color: string;
  electoralVotes: number;
  eventRankLabel?: string | null;
  eventsCount: number;
  peoplePerEV: number;
  population: number;
  spendingPerPerson: number;
  spendingUSD: number;
  stateName: string;
  x: number;
  y: number;
}

interface MapTooltipProps {
  activeMetric: MetricKey;
  tooltip: MapTooltipData | null;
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

export function MapTooltip({ activeMetric, tooltip }: MapTooltipProps) {
  const virtualReference = useMemo(
    () => (tooltip ? createVirtualReference(tooltip.x, tooltip.y) : null),
    [tooltip],
  );
  const { refs, floatingStyles, update } = useFloating({
    open: tooltip !== null,
    placement: 'bottom-start',
    middleware: [offset({ mainAxis: 12, crossAxis: 12 }), flip({ padding: 10 }), shift({ padding: 10 })],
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

  const dot = <span className="mt-[3px] h-2.5 w-2.5 flex-none rounded-full" style={{ backgroundColor: tooltip.color }} />;

  return (
    <FloatingPortal>
      <div
        ref={refs.setFloating}
        className="pointer-events-none z-50 max-w-[210px] rounded-2xl border border-slate-300/80 bg-[rgba(255,255,255,0.9)] px-2.5 py-2 text-[11px] leading-4 text-slate-700 shadow-[0_10px_24px_rgba(15,23,42,0.14)] backdrop-blur-[6px]"
        style={floatingStyles}
      >
        <div className="flex items-start gap-2">
          {dot}
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-medium text-slate-950">{tooltip.stateName}</div>

            {activeMetric === 'compareStates' ? null : activeMetric === 'votingPowerIndex' ? (
              <div className="mt-1 space-y-0.5">
                <div className="flex flex-wrap gap-x-2 gap-y-0.5">
                  <span className="text-slate-500">Population:</span>
                  <span className="font-medium text-slate-900">{formatCompactNumber(tooltip.population)}</span>
                  <span className="text-slate-500">Electoral Votes:</span>
                  <span className="font-medium text-slate-900">{formatInteger(tooltip.electoralVotes)}</span>
                </div>
                <div className="flex flex-wrap gap-x-1 gap-y-0.5">
                  <span className="font-medium text-slate-900">{formatPeople(tooltip.peoplePerEV)}</span>
                  <span className="text-slate-500">people per Electoral Vote</span>
                </div>
              </div>
            ) : activeMetric === 'eventsCount' ? (
              <div className="mt-1 space-y-0.5">
                <div className="flex flex-wrap gap-x-1.5 gap-y-0.5">
                  <span className="text-slate-500">Campaign Events:</span>
                  <span className="font-medium text-slate-900">{formatInteger(tooltip.eventsCount)}</span>
                </div>
                {tooltip.eventRankLabel ? (
                  <div className="flex flex-wrap gap-x-1.5 gap-y-0.5">
                    <span className="text-slate-500">Rank:</span>
                    <span className="font-medium text-slate-900">{tooltip.eventRankLabel}</span>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="mt-1 space-y-0.5">
                <div className="flex flex-wrap gap-x-1.5 gap-y-0.5">
                  <span className="text-slate-500">Campaign Spending:</span>
                  <span className="font-medium text-slate-900">{formatCompactCurrency(tooltip.spendingUSD)}</span>
                </div>
                <div className="flex flex-wrap gap-x-1.5 gap-y-0.5">
                  <span className="text-slate-500">Per person:</span>
                  <span className="font-medium text-slate-900">
                    {formatCurrencyPerPerson(tooltip.spendingPerPerson)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </FloatingPortal>
  );
}
