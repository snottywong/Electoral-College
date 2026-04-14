import { useEffect, useMemo, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { DataMethodologyModal } from './components/DataMethodologyModal';
import { Map } from './components/Map';
import { MetricToggle } from './components/MetricToggle';
import { RankingChart } from './components/RankingChart';
import { StateDetail } from './components/StateDetail';
import { stateMetrics } from './data/stateMetrics';
import { buildMetricColorScale } from './lib/metricScale';
import {
  buildCompetitionRankMetaMap,
  formatIndex,
  formatPeople,
  getMetricColorValue,
  sortStatesByRank,
} from './lib/metrics';
import { useAppStore } from './store/useAppStore';

const COMPUTED_STATES = stateMetrics;
const STATES_BY_FIPS = new globalThis.Map(COMPUTED_STATES.map((state) => [state.fips, state]));
const RANKED_STATES = sortStatesByRank(COMPUTED_STATES);
const DEFAULT_STATE = RANKED_STATES[0];

export default function App() {
  const [isMethodologyOpen, setMethodologyOpen] = useState(false);
  const activeMetric = useAppStore((state) => state.activeMetric);
  const compareStateAFips = useAppStore((state) => state.compareStateAFips);
  const compareStateBFips = useAppStore((state) => state.compareStateBFips);
  const selectedStateFips = useAppStore((state) => state.selectedStateFips);
  const setActiveMetric = useAppStore((state) => state.setActiveMetric);
  const setCompareStateA = useAppStore((state) => state.setCompareStateA);
  const setCompareStateB = useAppStore((state) => state.setCompareStateB);
  const setSelectedState = useAppStore((state) => state.setSelectedState);

  useEffect(() => {
    if (window.location.search) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`);
    }
  }, []);

  useEffect(() => {
    if (!selectedStateFips && DEFAULT_STATE) {
      setSelectedState(DEFAULT_STATE.fips);
    }
  }, [selectedStateFips, setSelectedState]);

  const selectedState = STATES_BY_FIPS.get(selectedStateFips ?? DEFAULT_STATE?.fips ?? '');
  const compareStateA = STATES_BY_FIPS.get(compareStateAFips ?? '');
  const compareStateB = STATES_BY_FIPS.get(compareStateBFips ?? '');
  const metricScale = useMemo(() => buildMetricColorScale(COMPUTED_STATES, activeMetric), [activeMetric]);
  const electoralInfluenceScale = useMemo(
    () => buildMetricColorScale(COMPUTED_STATES, 'votingPowerIndex'),
    [],
  );
  const rankingMetric = activeMetric === 'compareStates' ? 'votingPowerIndex' : activeMetric;
  const fallbackSelectedFips = selectedState?.fips ?? DEFAULT_STATE?.fips ?? '';
  const compareSelectedStateFips = useMemo(() => {
    const next: string[] = [];

    if (compareStateA) {
      next.push(compareStateA.fips);
    }

    if (compareStateB && compareStateB.fips !== compareStateA?.fips) {
      next.push(compareStateB.fips);
    }

    return next;
  }, [compareStateA, compareStateB]);
  const rankingHighlightedStateFips = useMemo(() => {
    if (activeMetric === 'compareStates') {
      return compareSelectedStateFips;
    }

    return [fallbackSelectedFips];
  }, [activeMetric, compareSelectedStateFips, fallbackSelectedFips]);
  const rankingHighlightColorsByFips = useMemo(
    () =>
      Object.fromEntries(
        rankingHighlightedStateFips.map((fips) => {
          const state = STATES_BY_FIPS.get(fips);

          if (!state) {
            return [fips, '#1d4ed8'];
          }

          return [
            fips,
            activeMetric === 'compareStates'
              ? electoralInfluenceScale.getColor(state.peoplePerEV)
              : metricScale.getColor(getMetricColorValue(state, activeMetric)),
          ];
        }),
      ),
    [activeMetric, electoralInfluenceScale, metricScale, rankingHighlightedStateFips],
  );
  const mapFillOverridesByFips = useMemo(
    () =>
      activeMetric === 'compareStates'
        ? Object.fromEntries(
            compareSelectedStateFips.map((fips) => {
              const state = STATES_BY_FIPS.get(fips);
              return state ? [fips, electoralInfluenceScale.getColor(state.peoplePerEV)] : [fips, '#64748b'];
            }),
          )
        : {},
    [activeMetric, compareSelectedStateFips, electoralInfluenceScale],
  );
  const eventRankMetaByFips = useMemo(
    () => buildCompetitionRankMetaMap(COMPUTED_STATES, (state) => state.eventsCount),
    [],
  );

  if (!selectedState || !DEFAULT_STATE) {
    return null;
  }

  const selectionAnnouncement =
    activeMetric === 'compareStates'
      ? compareStateA && compareStateB
        ? `Comparing ${compareStateA.name} and ${compareStateB.name}. A voter in ${compareStateB.name} has ${formatIndex(
            compareStateA.peoplePerEV / compareStateB.peoplePerEV,
          )} times the electoral influence of a voter in ${compareStateA.name}.`
        : compareStateA
          ? `${compareStateA.name} selected for comparison. Select one more state.`
          : 'Compare mode active. Select two states to compare their electoral influence.'
      : `Selected ${selectedState.name}. Electoral influence rank ${selectedState.rank}. ${formatPeople(
          selectedState.peoplePerEV,
        )} people per electoral vote.`;

  const handleStateSelection = (fips: string) => {
    setSelectedState(fips);

    if (activeMetric === 'compareStates') {
      if (!compareStateAFips) {
        setCompareStateA(fips);
        setCompareStateB(null);
        return;
      }

      if (!compareStateBFips) {
        if (compareStateAFips !== fips) {
          setCompareStateB(fips);
        }
        return;
      }

      if (compareStateBFips !== fips) {
        setCompareStateA(compareStateBFips);
        setCompareStateB(fips);
      }
    }
  };

  return (
    <div className="relative isolate min-h-screen overflow-hidden text-slate-900">
      <div className="pointer-events-none absolute inset-0 bg-page-grid bg-[size:28px_28px] opacity-[0.15]" />
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {selectionAnnouncement}
      </div>

      <div className="relative mx-auto max-w-7xl px-4 py-6 md:px-6 lg:px-8">
        <header className="rounded-[24px] border border-white/60 bg-white/72 px-4 py-4 shadow-glow backdrop-blur lg:px-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="max-w-[40rem]">
              <h1 className="font-display text-[clamp(1.32rem,4.25vw,3.2rem)] font-bold leading-[0.95] tracking-[-0.03em] text-slate-950 whitespace-nowrap">
                Not All Votes Are Equal
              </h1>
              <p className="mt-2 max-w-[40rem] text-sm leading-5 text-slate-600 sm:text-base sm:leading-6">
                Explore how the Electoral College changes the weight of your vote; and why
                presidential campaigns ignore most states.
              </p>
              <p className="mt-2 text-xs font-medium uppercase tracking-[0.14em] text-emerald-700/90 sm:text-[13px]">
                Start by selecting a state or switching metrics
              </p>
            </div>

            <button
              type="button"
              onClick={() => setMethodologyOpen(true)}
              className="shrink-0 self-start rounded-full border border-emerald-950/10 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition hover:bg-emerald-50"
            >
              Data Sources
            </button>
          </div>
        </header>

        <main className="mt-3 grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(360px,0.9fr)] xl:items-stretch">
          <div className="flex flex-col gap-2 xl:h-full">
            <MetricToggle activeMetric={activeMetric} onChange={setActiveMetric} />
            <div className="relative flex-1 xl:min-h-0">
              <Map
                activeMetric={activeMetric}
                eventRankMetaByFips={eventRankMetaByFips}
                fillOverridesByFips={mapFillOverridesByFips}
                highlightedStateFips={
                  activeMetric === 'compareStates' ? compareSelectedStateFips : [selectedState.fips]
                }
                scale={metricScale}
                states={COMPUTED_STATES}
                onSelectState={handleStateSelection}
              />
            </div>
          </div>

          <div className="xl:h-full">
            <StateDetail
              activeMetric={activeMetric}
              compareStateA={compareStateA ?? null}
              compareStateB={compareStateB ?? null}
              eventRankMetaByFips={eventRankMetaByFips}
              state={selectedState}
            />
          </div>
        </main>

        <section className="mt-6">
          <RankingChart
            activeMetric={rankingMetric}
            eventRankMetaByFips={eventRankMetaByFips}
            highlightedStateFips={rankingHighlightedStateFips}
            highlightColorsByFips={rankingHighlightColorsByFips}
            states={COMPUTED_STATES}
            onSelectState={handleStateSelection}
          />
        </section>
      </div>

      <DataMethodologyModal
        isOpen={isMethodologyOpen}
        onClose={() => setMethodologyOpen(false)}
        state={selectedState}
      />
      <Analytics />
    </div>
  );
}
