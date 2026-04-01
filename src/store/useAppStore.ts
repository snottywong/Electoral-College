import { create } from 'zustand';
import type { MetricKey } from '../types';

interface AppState {
  activeMetric: MetricKey;
  selectedStateFips: string | null;
  compareStateAFips: string | null;
  compareStateBFips: string | null;
  setActiveMetric: (metric: MetricKey) => void;
  setSelectedState: (fips: string) => void;
  setCompareStateA: (fips: string | null) => void;
  setCompareStateB: (fips: string | null) => void;
}

export const useAppStore = create<AppState>((set) => ({
  activeMetric: 'votingPowerIndex',
  selectedStateFips: null,
  compareStateAFips: null,
  compareStateBFips: null,
  setActiveMetric: (metric) => set({ activeMetric: metric }),
  setSelectedState: (fips) => set({ selectedStateFips: fips }),
  setCompareStateA: (fips) => set({ compareStateAFips: fips }),
  setCompareStateB: (fips) => set({ compareStateBFips: fips }),
}));
