import { buildCompetitionRankMetaMap, computeMetrics } from './metrics';
import type { StateMetricRecord } from '../types';

describe('computeMetrics', () => {
  it('uses the worst people-per-EV state as the 1.0 electoral influence baseline', () => {
    const sample: StateMetricRecord[] = [
      {
        fips: '01',
        abbreviation: 'AA',
        name: 'Alpha',
        population: 300,
        electoralVotes: 2,
        eventsCount: 0,
        spendingUSD: 0,
      },
      {
        fips: '02',
        abbreviation: 'BB',
        name: 'Beta',
        population: 90,
        electoralVotes: 1,
        eventsCount: 0,
        spendingUSD: 0,
      },
      {
        fips: '03',
        abbreviation: 'CC',
        name: 'Gamma',
        population: 200,
        electoralVotes: 2,
        eventsCount: 0,
        spendingUSD: 0,
      },
    ];

    const result = computeMetrics(sample);
    const alpha = result.find((state) => state.name === 'Alpha');
    const beta = result.find((state) => state.name === 'Beta');
    const gamma = result.find((state) => state.name === 'Gamma');

    expect(alpha?.peoplePerEV).toBe(150);
    expect(beta?.peoplePerEV).toBe(90);
    expect(gamma?.peoplePerEV).toBe(100);
    expect(alpha?.votingPowerIndex).toBe(1);
    expect(beta?.votingPowerIndex).toBeCloseTo(1.6667, 4);
    expect(gamma?.votingPowerIndex).toBe(1.5);
  });

  it('assigns ranks in descending electoral influence order', () => {
    const sample: StateMetricRecord[] = [
      {
        fips: '01',
        abbreviation: 'AA',
        name: 'Alpha',
        population: 120,
        electoralVotes: 1,
        eventsCount: 0,
        spendingUSD: 0,
      },
      {
        fips: '02',
        abbreviation: 'BB',
        name: 'Beta',
        population: 100,
        electoralVotes: 1,
        eventsCount: 0,
        spendingUSD: 0,
      },
      {
        fips: '03',
        abbreviation: 'CC',
        name: 'Gamma',
        population: 80,
        electoralVotes: 1,
        eventsCount: 0,
        spendingUSD: 0,
      },
    ];

    const result = computeMetrics(sample).sort((a, b) => a.rank - b.rank);

    expect(result[0].name).toBe('Gamma');
    expect(result[0].rank).toBe(1);
    expect(result[2].name).toBe('Alpha');
    expect(result[2].votingPowerIndex).toBe(1);
  });
});

describe('buildCompetitionRankMetaMap', () => {
  it('uses standard competition ranking and marks ties', () => {
    const sample = computeMetrics([
      {
        fips: '01',
        abbreviation: 'AA',
        name: 'Alpha',
        population: 100,
        electoralVotes: 1,
        eventsCount: 10,
        spendingUSD: 0,
      },
      {
        fips: '02',
        abbreviation: 'BB',
        name: 'Beta',
        population: 100,
        electoralVotes: 1,
        eventsCount: 8,
        spendingUSD: 0,
      },
      {
        fips: '03',
        abbreviation: 'CC',
        name: 'Gamma',
        population: 100,
        electoralVotes: 1,
        eventsCount: 8,
        spendingUSD: 0,
      },
      {
        fips: '04',
        abbreviation: 'DD',
        name: 'Delta',
        population: 100,
        electoralVotes: 1,
        eventsCount: 4,
        spendingUSD: 0,
      },
    ]);

    const result = buildCompetitionRankMetaMap(sample, (state) => state.eventsCount);

    expect(result.get('01')).toEqual({ rank: 1, tied: false });
    expect(result.get('02')).toEqual({ rank: 2, tied: true });
    expect(result.get('03')).toEqual({ rank: 2, tied: true });
    expect(result.get('04')).toEqual({ rank: 4, tied: false });
  });
});
