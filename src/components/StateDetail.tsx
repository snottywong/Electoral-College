import type { ComputedStateMetric, MetricKey } from '../types';
import {
  type CompetitionRankMeta,
  formatCurrency,
  formatCurrencyPerPerson,
  formatIndex,
  formatInteger,
  formatPeople,
  getSpendingPerPerson,
} from '../lib/metrics';

interface StateDetailProps {
  activeMetric: MetricKey;
  compareStateA: ComputedStateMetric | null;
  compareStateB: ComputedStateMetric | null;
  eventRankMetaByFips: Map<string, CompetitionRankMeta>;
  state: ComputedStateMetric;
}

export function StateDetail({
  activeMetric,
  compareStateA,
  compareStateB,
  eventRankMetaByFips,
  state,
}: StateDetailProps) {
  const eventRankMeta = eventRankMetaByFips.get(state.fips) ?? {
    rank: eventRankMetaByFips.size,
    tied: false,
  };
  const eventRankLabel = `#${eventRankMeta.rank}${eventRankMeta.tied ? ' (tied)' : ''}`;
  const spendingPerPerson = getSpendingPerPerson(state);
  const compareRelativeInfluence =
    compareStateA && compareStateB ? compareStateA.peoplePerEV / compareStateB.peoplePerEV : null;
  const compareRelativeInfluenceLabel =
    compareRelativeInfluence !== null ? formatIndex(compareRelativeInfluence) : null;
  const stats =
    activeMetric === 'votingPowerIndex'
      ? [
          { label: 'Population', value: formatInteger(state.population) },
          { label: 'Electoral votes', value: formatInteger(state.electoralVotes) },
          { label: 'People per electoral vote', value: formatPeople(state.peoplePerEV) },
          { label: 'Electoral influence rank', value: `#${state.rank}` },
        ]
      : activeMetric === 'eventsCount'
        ? [
            { label: 'Population', value: formatInteger(state.population) },
            {
              label: 'Presidential campaign events (2023-2024)',
              value: formatInteger(state.eventsCount),
            },
            { label: 'Campaign Events Rank', value: eventRankLabel },
          ]
        : [
            { label: 'Population', value: formatInteger(state.population) },
            {
              label: 'Presidential campaign spending (2023-2024)',
              value: formatCurrency(state.spendingUSD),
            },
            {
              label: 'Campaign spending per person',
              value: formatCurrencyPerPerson(spendingPerPerson),
            },
          ];

  return (
    <aside className="flex h-full flex-col rounded-[28px] border border-emerald-950/10 bg-white/88 p-5 shadow-glow backdrop-blur lg:sticky lg:top-4">
      <div className="flex flex-col gap-3 border-b border-emerald-950/10 pb-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700">
            State details
          </div>
          <h2 className="mt-2 font-display text-3xl font-semibold text-slate-950">
            {activeMetric === 'compareStates'
              ? compareStateA && compareStateB
                ? `${compareStateA.name} vs ${compareStateB.name}`
                : 'Compare States'
              : state.name}
          </h2>
        </div>
      </div>

      {activeMetric === 'compareStates' ? (
        <div className="mt-4 grid gap-2">
          {compareStateA ? (
            <div className="rounded-[20px] border border-emerald-950/10 bg-emerald-50/45 px-4 py-3">
              <div className="text-base font-semibold text-slate-950">{compareStateA.name}</div>
              <div className="mt-1 text-sm text-slate-600">
                <span className="font-medium text-slate-700">People per electoral vote</span>{' '}
                <span className="font-semibold text-slate-950">{formatPeople(compareStateA.peoplePerEV)}</span>
              </div>
            </div>
          ) : null}

          {compareStateB ? (
            <div className="rounded-[20px] border border-emerald-950/10 bg-emerald-50/45 px-4 py-3">
              <div className="text-base font-semibold text-slate-950">{compareStateB.name}</div>
              <div className="mt-1 text-sm text-slate-600">
                <span className="font-medium text-slate-700">People per electoral vote</span>{' '}
                <span className="font-semibold text-slate-950">{formatPeople(compareStateB.peoplePerEV)}</span>
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="mt-4 grid gap-2">
          {stats.map((item) => (
            <div
              key={item.label}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-[20px] border border-emerald-950/10 bg-emerald-50/45 px-4 py-3"
            >
              <div className="text-sm font-medium text-slate-600">{item.label}</div>
              <div className="text-base font-semibold text-slate-950">{item.value}</div>
            </div>
          ))}
        </div>
      )}

      {activeMetric === 'compareStates' ? (
        compareStateA && compareStateB && compareRelativeInfluenceLabel ? (
          <div className="mt-4 rounded-[24px] bg-slate-950 p-4 text-slate-100">
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-200">
              Relative electoral influence
            </div>
            <div className="mt-3 text-center text-3xl font-semibold text-white">
              <span className="inline-flex items-baseline gap-0">
                <span>{compareRelativeInfluenceLabel}</span>
                <span>x</span>
              </span>
            </div>
            <p className="mt-3 text-sm leading-6 text-slate-200">
              {`A vote cast in ${compareStateB.name} carries ${compareRelativeInfluenceLabel} times the weight of a vote cast in ${compareStateA.name}.`}
            </p>
          </div>
        ) : (
          <div className="mt-4 rounded-[24px] border border-dashed border-emerald-950/10 bg-emerald-50/45 p-4 text-sm text-slate-600">
            Select two states in succession on the map to compare them here.
          </div>
        )
      ) : null}

      <div className="flex-1" />
    </aside>
  );
}
