import { Fragment, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FocusEvent, KeyboardEvent, MouseEvent } from 'react';
import { geoAlbersUsa, geoPath } from 'd3-geo';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import { feature, mesh } from 'topojson-client';
import usStatesTopology from 'us-atlas/states-10m.json';
import type { MetricColorScale } from '../lib/metricScale';
import { METRIC_META } from '../lib/metricScale';
import { type CompetitionRankMeta, getMetricColorValue, getMetricValue, getSpendingPerPerson } from '../lib/metrics';
import type { ComputedStateMetric, MetricKey } from '../types';
import { Legend } from './Legend';
import { MapTooltip, type MapTooltipData } from './MapTooltip';

interface MapProps {
  activeMetric: MetricKey;
  eventRankMetaByFips: Map<string, CompetitionRankMeta>;
  fillOverridesByFips?: Record<string, string>;
  highlightedStateFips: string[];
  scale: MetricColorScale;
  states: ComputedStateMetric[];
  onSelectState: (fips: string) => void;
}

type StateFeature = Feature<Geometry> & { id?: string | number };
type DirectionKey = 'ArrowDown' | 'ArrowLeft' | 'ArrowRight' | 'ArrowUp';
type StateShape = {
  centroid: [number, number];
  fips: string;
  path: string;
};
type SvgTooltipEvent = MouseEvent<SVGElement> | FocusEvent<SVGElement>;
type StatesTopology = {
  objects: {
    states: unknown;
  };
};

const MAP_WIDTH = 960;
const MAP_HEIGHT = 600;
const DC_FIPS = '11';
const NON_STATE_FIPS = new Set(['60', '66', '69', '72', '78']);
const topology = usStatesTopology as StatesTopology;
const geometry = topology.objects.states;
const stateCollection = feature(
  topology as never,
  geometry as never,
) as unknown as FeatureCollection<Geometry>;
const stateOnlyCollection: FeatureCollection<Geometry> = {
  type: 'FeatureCollection',
  features: (stateCollection.features as StateFeature[]).filter(
    (featureItem) => !NON_STATE_FIPS.has(toFips(featureItem.id)),
  ),
};
const projection = geoAlbersUsa().fitSize([MAP_WIDTH, MAP_HEIGHT], stateOnlyCollection);
const pathGenerator = geoPath(projection);
const STATE_SHAPES: StateShape[] = stateOnlyCollection.features
  .map((featureItem) => ({
    centroid: pathGenerator.centroid(featureItem) as [number, number],
    fips: toFips((featureItem as StateFeature).id),
    path: pathGenerator(featureItem) ?? '',
  }))
  .filter((shape) => shape.path.length > 0);
const BORDERS_PATH =
  pathGenerator(
    mesh(
      topology as never,
      geometry as never,
      (a, b) => !NON_STATE_FIPS.has(toFips(a.id)) && !NON_STATE_FIPS.has(toFips(b.id)) && a !== b,
    ) as never,
  ) ?? '';

function toFips(id: string | number | undefined) {
  return String(id ?? '').padStart(2, '0');
}

function findAdjacentStateFips(currentFips: string, direction: DirectionKey, shapes: StateShape[]) {
  const currentShape = shapes.find((shape) => shape.fips === currentFips);

  if (!currentShape) {
    return null;
  }

  const [currentX, currentY] = currentShape.centroid;
  let bestMatch: { fips: string; score: number } | null = null;

  for (const shape of shapes) {
    if (shape.fips === currentFips) {
      continue;
    }

    const [candidateX, candidateY] = shape.centroid;
    const deltaX = candidateX - currentX;
    const deltaY = candidateY - currentY;

    if (direction === 'ArrowRight' && deltaX <= 4) {
      continue;
    }

    if (direction === 'ArrowLeft' && deltaX >= -4) {
      continue;
    }

    if (direction === 'ArrowDown' && deltaY <= 4) {
      continue;
    }

    if (direction === 'ArrowUp' && deltaY >= -4) {
      continue;
    }

    const primaryDistance =
      direction === 'ArrowLeft' || direction === 'ArrowRight' ? Math.abs(deltaX) : Math.abs(deltaY);
    const secondaryDistance =
      direction === 'ArrowLeft' || direction === 'ArrowRight' ? Math.abs(deltaY) : Math.abs(deltaX);
    const score = primaryDistance + secondaryDistance * 0.65;

    if (!bestMatch || score < bestMatch.score) {
      bestMatch = { fips: shape.fips, score };
    }
  }

  return bestMatch?.fips ?? null;
}

interface MapSvgProps {
  activeMetric: MetricKey;
  displayMetric: MetricKey;
  fillOverridesByFips: Record<string, string>;
  highlightedStateFips: string[];
  onClearTooltip: () => void;
  onSelectState: (fips: string) => void;
  onShowTooltip: (event: SvgTooltipEvent, state: ComputedStateMetric) => void;
  scale: MetricColorScale;
  stateMap: Map<string, ComputedStateMetric>;
  visibleShapes: StateShape[];
}

const MapSvg = memo(function MapSvg({
  activeMetric,
  displayMetric,
  fillOverridesByFips,
  highlightedStateFips,
  onClearTooltip,
  onSelectState,
  onShowTooltip,
  scale,
  stateMap,
  visibleShapes,
}: MapSvgProps) {
  const [focusedStateFips, setFocusedStateFips] = useState<string | null>(null);
  const pathRefs = useRef(new globalThis.Map<string, SVGElement>());
  const highlightedFips = useMemo(() => new Set(highlightedStateFips), [highlightedStateFips]);
  const highlightedShapes = useMemo(
    () => visibleShapes.filter((shape) => highlightedFips.has(shape.fips)),
    [highlightedFips, visibleShapes],
  );
  const nonSelectedShapes = useMemo(
    () => visibleShapes.filter((shape) => !highlightedFips.has(shape.fips)),
    [highlightedFips, visibleShapes],
  );

  useEffect(() => {
    if (focusedStateFips && !highlightedFips.has(focusedStateFips)) {
      setFocusedStateFips(null);
    }
  }, [focusedStateFips, highlightedFips]);

  const handleArrowNavigation = useCallback(
    (currentFips: string, key: DirectionKey) => {
      const nextFips = findAdjacentStateFips(currentFips, key, visibleShapes);

      if (!nextFips) {
        return;
      }

      pathRefs.current.get(nextFips)?.focus();
    },
    [visibleShapes],
  );

  function renderState(shape: StateShape, selected: boolean) {
    const state = stateMap.get(shape.fips);

    if (!state) {
      return null;
    }

    const focused = shape.fips === focusedStateFips;
    const isDistrictOfColumbia = shape.fips === DC_FIPS;
    const metricValue = getMetricValue(state, displayMetric);
    const colorValue = getMetricColorValue(state, activeMetric);
    const fill = fillOverridesByFips[shape.fips] ?? scale.getColor(colorValue);
    const interactiveLabel = `${state.name}${selected ? ', selected' : ''}. ${METRIC_META[displayMetric].label}: ${METRIC_META[
      displayMetric
    ].valueFormatter(metricValue)}. Press Enter to select. Use arrow keys to move to nearby states.`;
    const sharedInteractionProps = {
      'aria-keyshortcuts': 'ArrowUp ArrowDown ArrowLeft ArrowRight Enter Space',
      'aria-label': interactiveLabel,
      onMouseEnter: (event: MouseEvent<SVGElement>) => onShowTooltip(event, state),
      onMouseLeave: onClearTooltip,
      onFocus: (event: FocusEvent<SVGElement>) => {
        setFocusedStateFips(shape.fips);
        onShowTooltip(event, state);
      },
      onBlur: () => {
        setFocusedStateFips((current) => (current === shape.fips ? null : current));
        onClearTooltip();
      },
      onClick: () => onSelectState(shape.fips),
      onKeyDown: (event: KeyboardEvent<SVGElement>) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelectState(shape.fips);
          return;
        }

        if (
          event.key === 'ArrowUp' ||
          event.key === 'ArrowDown' ||
          event.key === 'ArrowLeft' ||
          event.key === 'ArrowRight'
        ) {
          event.preventDefault();
          handleArrowNavigation(shape.fips, event.key);
        }
      },
    };

    return (
      <Fragment key={shape.fips}>
        <path
          ref={(node) => {
            if (!isDistrictOfColumbia) {
              if (node) {
                pathRefs.current.set(shape.fips, node);
              } else {
                pathRefs.current.delete(shape.fips);
              }
            }
          }}
          d={shape.path}
          role={isDistrictOfColumbia ? undefined : 'button'}
          tabIndex={isDistrictOfColumbia ? -1 : 0}
          aria-hidden={isDistrictOfColumbia || undefined}
          aria-pressed={isDistrictOfColumbia ? undefined : selected}
          {...(!isDistrictOfColumbia ? sharedInteractionProps : {})}
          fill={fill}
          pointerEvents={isDistrictOfColumbia ? 'none' : undefined}
          filter={selected ? 'url(#selected-state-shadow)' : focused ? 'url(#focused-state-shadow)' : undefined}
          stroke={selected ? '#0f172a' : focused ? '#1e293b' : 'rgba(255,255,255,0.94)'}
          strokeWidth={selected ? 4.5 : focused ? 3 : 1.15}
          vectorEffect="non-scaling-stroke"
          className="cursor-pointer focus:outline-none"
          style={{
            transition:
              'fill 280ms cubic-bezier(0.22, 1, 0.36, 1), stroke 220ms ease, stroke-width 220ms ease, filter 220ms ease, opacity 180ms ease',
          }}
        />
        {isDistrictOfColumbia ? (
          <circle
            ref={(node) => {
              if (node) {
                pathRefs.current.set(shape.fips, node);
              } else {
                pathRefs.current.delete(shape.fips);
              }
            }}
            cx={shape.centroid[0]}
            cy={shape.centroid[1]}
            r={selected ? 8 : focused ? 7 : 6.5}
            role="button"
            tabIndex={0}
            aria-pressed={selected}
            {...sharedInteractionProps}
            fill={fill}
            filter={selected ? 'url(#selected-state-shadow)' : focused ? 'url(#focused-state-shadow)' : undefined}
            stroke={selected ? '#0f172a' : focused ? '#1e293b' : 'rgba(255,255,255,0.98)'}
            strokeWidth={selected ? 3 : focused ? 2.5 : 2}
            className="cursor-pointer focus:outline-none"
            style={{
              transition:
                'fill 280ms cubic-bezier(0.22, 1, 0.36, 1), stroke 220ms ease, stroke-width 220ms ease, filter 220ms ease, r 180ms ease',
            }}
          />
        ) : null}
      </Fragment>
    );
  }

  return (
    <svg
      className="block h-auto max-h-full w-full"
      viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
      role="img"
      aria-label={
        activeMetric === 'compareStates'
          ? 'United States map for comparing electoral influence. Use arrow keys to move between states and press Enter to select two states for comparison.'
          : `United States map colored by ${METRIC_META[activeMetric].label}. Use arrow keys to move between states and press Enter to select.`
      }
    >
      <defs>
        <filter id="selected-state-shadow" x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="0" dy="5" stdDeviation="6" floodColor="#0f3b2d" floodOpacity="0.28" />
        </filter>
        <filter id="focused-state-shadow" x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#111827" floodOpacity="0.16" />
        </filter>
      </defs>

      {nonSelectedShapes.map((shape) => renderState(shape, false))}
      <path
        d={BORDERS_PATH}
        fill="none"
        stroke="rgba(255,255,255,0.82)"
        strokeLinejoin="round"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
        pointerEvents="none"
      />
      {highlightedShapes.map((shape) => renderState(shape, true))}
    </svg>
  );
});

export function Map({
  activeMetric,
  eventRankMetaByFips,
  fillOverridesByFips = {},
  highlightedStateFips,
  scale,
  states,
  onSelectState,
}: MapProps) {
  const [tooltip, setTooltip] = useState<MapTooltipData | null>(null);
  const displayMetric = activeMetric === 'compareStates' ? 'votingPowerIndex' : activeMetric;
  const stateMap = useMemo(
    () => new globalThis.Map(states.map((state) => [state.fips, state])),
    [states],
  );
  const visibleShapes = useMemo(
    () => STATE_SHAPES.filter((shape) => stateMap.has(shape.fips)),
    [stateMap],
  );
  const showTooltip = useCallback(
    (event: SvgTooltipEvent, state: ComputedStateMetric) => {
      const color = fillOverridesByFips[state.fips] ?? scale.getColor(getMetricColorValue(state, activeMetric));
      const bounds = event.currentTarget.getBoundingClientRect();
      const eventRankMeta = eventRankMetaByFips.get(state.fips);
      const eventRankLabel = eventRankMeta
        ? `#${eventRankMeta.rank}${eventRankMeta.tied ? ' (tied)' : ''}`
        : null;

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
        x: bounds.left,
        y: bounds.bottom,
      });
    },
    [activeMetric, eventRankMetaByFips, fillOverridesByFips, scale],
  );
  const clearTooltip = useCallback(() => setTooltip(null), []);

  return (
    <div className="relative flex h-full min-h-[30rem] flex-col overflow-hidden rounded-[32px] border border-emerald-950/10 bg-white/85 p-2 shadow-glow backdrop-blur md:p-3">
      <div className="flex min-h-0 flex-1 items-start justify-center">
        <MapSvg
          activeMetric={activeMetric}
          displayMetric={displayMetric}
          fillOverridesByFips={fillOverridesByFips}
          highlightedStateFips={highlightedStateFips}
          onClearTooltip={clearTooltip}
          onSelectState={onSelectState}
          onShowTooltip={showTooltip}
          scale={scale}
          stateMap={stateMap}
          visibleShapes={visibleShapes}
        />
      </div>

      {activeMetric !== 'compareStates' ? (
        <div className="mt-3 w-full">
          <Legend scale={scale} />
        </div>
      ) : null}

      <MapTooltip activeMetric={activeMetric} tooltip={tooltip} />
    </div>
  );
}
