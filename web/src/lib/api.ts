import axios from "axios";

export interface FeatureExplanation {
  feature: string;
  importance: number;
  description: string;
}

export interface PredictionResponse {
  route: "approve" | "direct_fraud" | "heavy";
  light_prob: number;
  heavy_prob: number | null;
  latency_ms: number;
  explanations?: FeatureExplanation[];
}

export interface StatsResponse {
  total_requests: number;
  heavy_invocations: number;
  heavy_percentage: number;
  approve_percentage: number;
  direct_fraud_percentage: number;
  avg_latency: number;
  compute_reduction_estimate: number;
  route_counts: Record<string, number>;
}

export interface ThresholdsResponse {
  low: number;
  high: number;
}

export interface SimulationResponse {
  expected_heavy_percentage: number;
  estimated_recall: number;
  cost_savings_per_million: number;
}

export interface Location {
  country: string;
  city: string;
  lat: number;
  lng: number;
  ip_address: string;
}

export interface TransactionPayload {
  step: number;
  type: string;
  amount: number;
  oldbalanceOrg: number;
  newbalanceOrig: number;
  oldbalanceDest: number;
  newbalanceDest: number;
  location?: Location;
}

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
});

export async function fetchStats(): Promise<StatsResponse> {
  const { data } = await client.get<StatsResponse>("/stats");
  return data;
}

export async function updateThresholds(low: number, high: number): Promise<ThresholdsResponse> {
  const { data } = await client.post<ThresholdsResponse>("/thresholds", { low, high });
  return data;
}

export async function runSimulation(
  number_of_transactions: number,
): Promise<SimulationResponse> {
  const { data } = await client.post<SimulationResponse>("/simulate", {
    number_of_transactions,
  });
  return data;
}

export async function sendPrediction(payload: Record<string, unknown>): Promise<PredictionResponse> {
  const { data } = await client.post<PredictionResponse>("/predict", payload);
  return data;
}

export async function sampleTransaction(): Promise<TransactionPayload> {
  const { data } = await client.get<TransactionPayload>("/sample-transaction");
  return data;
}

export async function toggleInjection(injectFraud: boolean): Promise<{ status: string, inject_fraud: boolean }> {
  const { data } = await client.post<{ status: string, inject_fraud: boolean }>("/toggle-injection", { injectFraud });
  return data;
}

