import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { PredictionResponse, SimulationResponse, StatsResponse, Location, FeatureExplanation } from "./api";

type RouteType = PredictionResponse["route"];

export interface LatencyPoint {
  index: number;
  latency: number;
}

export interface StreamRow {
  id: number;
  amount: number;
  light_prob: number;
  route: RouteType;
  latency_ms: number;
  timestamp: number;
  location?: Location;
  explanations?: FeatureExplanation[];
}

interface LiveStreamStats {
  totalProcessed: number;
  heavyInvocations: number;
  directFraudCount: number;
  approveCount: number;
}

interface AppState {
  // Dashboard
  stats: StatsResponse | null;
  simulation: SimulationResponse | null;
  latencySeries: LatencyPoint[];
  setStats: (s: StatsResponse) => void;
  setSimulation: (s: SimulationResponse) => void;
  pushLatency: (ms: number) => void;

  // Live stream
  streamRows: StreamRow[];
  streamStats: LiveStreamStats;
  lastRoute: RouteType | null;
  streamIdCounter: number;
  injectFraud: boolean;
  pushStreamRow: (row: Omit<StreamRow, "id" | "timestamp">) => void;
  setLastRoute: (r: RouteType) => void;
  setInjectFraud: (v: boolean) => void;
  resetStreamStats: () => void;

  // Thresholds
  thresholdLow: number;
  thresholdHigh: number;
  setThresholdLow: (v: number) => void;
  setThresholdHigh: (v: number) => void;

  // Simulation page
  simTxCount: number;
  simResult: SimulationResponse | null;
  setSimTxCount: (v: number) => void;
  setSimResult: (v: SimulationResponse | null) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      // Dashboard
      stats: null,
      simulation: null,
      latencySeries: [],
      setStats: (s) => set({ stats: s }),
      setSimulation: (s) => set({ simulation: s }),
      pushLatency: (ms) =>
        set((state) => {
          const nextIndex =
            state.latencySeries.length > 0
              ? state.latencySeries[state.latencySeries.length - 1].index + 1
              : 0;
          const next = [...state.latencySeries, { index: nextIndex, latency: ms }];
          return { latencySeries: next.slice(-60) };
        }),

      // Live stream
      streamRows: [],
      streamStats: {
        totalProcessed: 0,
        heavyInvocations: 0,
        directFraudCount: 0,
        approveCount: 0,
      },
      lastRoute: null,
      streamIdCounter: 1,
      injectFraud: false,
      pushStreamRow: (row) =>
        set((state) => {
          const id = state.streamIdCounter;
          const newRow: StreamRow = { ...row, id, timestamp: Date.now() };
          return {
            streamRows: [newRow, ...state.streamRows].slice(0, 80),
            streamIdCounter: id + 1,
            streamStats: {
              totalProcessed: state.streamStats.totalProcessed + 1,
              heavyInvocations:
                state.streamStats.heavyInvocations + (row.route === "heavy" ? 1 : 0),
              directFraudCount:
                state.streamStats.directFraudCount + (row.route === "direct_fraud" ? 1 : 0),
              approveCount: state.streamStats.approveCount + (row.route === "approve" ? 1 : 0),
            },
          };
        }),
      setLastRoute: (r) => set({ lastRoute: r }),
      setInjectFraud: (v) => set({ injectFraud: v }),
      resetStreamStats: () =>
        set({
          streamRows: [],
          streamStats: {
            totalProcessed: 0,
            heavyInvocations: 0,
            directFraudCount: 0,
            approveCount: 0,
          },
          streamIdCounter: 1,
          lastRoute: null,
        }),

      // Thresholds
      thresholdLow: 0.005,
      thresholdHigh: 0.8,
      setThresholdLow: (v) => set({ thresholdLow: v }),
      setThresholdHigh: (v) => set({ thresholdHigh: v }),

      // Simulation page
      simTxCount: 50000,
      simResult: null,
      setSimTxCount: (v) => set({ simTxCount: v }),
      setSimResult: (v) => set({ simResult: v }),
    }),
    {
      name: "fraudoptima-store",
      partialize: (state) => ({
        stats: state.stats,
        simulation: state.simulation,
        latencySeries: state.latencySeries,
        streamRows: state.streamRows,
        streamStats: state.streamStats,
        lastRoute: state.lastRoute,
        streamIdCounter: state.streamIdCounter,
        injectFraud: state.injectFraud,
        thresholdLow: state.thresholdLow,
        thresholdHigh: state.thresholdHigh,
        simTxCount: state.simTxCount,
        simResult: state.simResult,
      }),
    },
  ),
);
