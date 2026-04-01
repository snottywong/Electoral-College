import type { MetricColorScale } from '../lib/metricScale';

interface LegendProps {
  scale: MetricColorScale;
}

export function Legend({ scale }: LegendProps) {
  const ariaLabel = `${scale.meta.legendTitle} legend. Minimum ${scale.legend.minLabel}${
    scale.legend.midpointLabel ? `, midpoint ${scale.legend.midpointLabel}` : ''
  }, maximum ${scale.legend.maxLabel}.`;

  return (
    <div
      role="img"
      aria-label={ariaLabel}
      className="w-full rounded-[22px] border border-white/70 bg-white/92 p-3 shadow-lg backdrop-blur"
    >
      <div className="mb-2 text-[11px] font-medium text-slate-600">{scale.meta.legendMeasureLabel}</div>
      <div
        className="h-3 rounded-full border border-black/10"
        style={{ backgroundImage: scale.legend.gradient }}
      />
      <div
        className={`mt-2 grid text-[11px] font-medium text-slate-700 ${
          scale.legend.midpointLabel ? 'grid-cols-[1fr_auto_1fr]' : 'grid-cols-[1fr_1fr]'
        }`}
      >
        <span>{scale.legend.minLabel}</span>
        {scale.legend.midpointLabel ? (
          <span className="invisible text-center sm:visible">{scale.legend.midpointLabel}</span>
        ) : null}
        <span className="text-right">{scale.legend.maxLabel}</span>
      </div>
    </div>
  );
}
