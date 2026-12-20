import { useState } from "react";
import { runSimulation } from "../lib/api";
import { useAppStore } from "../lib/store";
import { FlaskConical, Play, Loader2, AlertCircle, TrendingUp, Cpu, IndianRupee } from "lucide-react";

const ResultCard = ({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: typeof TrendingUp;
  label: string;
  value: string;
  color: string;
}) => (
  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" style={{ boxShadow: "var(--shadow-sm)" }}>
    <div className="flex items-center gap-2 mb-2">
      <Icon size={14} style={{ color }} />
      <span className="text-xs font-medium text-[var(--muted)] uppercase tracking-wider">{label}</span>
    </div>
    <p className="text-xl font-semibold tracking-tight text-[var(--text)]">{value}</p>
  </div>
);

const SimulationPage = () => {
  const n = useAppStore((s) => s.simTxCount);
  const result = useAppStore((s) => s.simResult);
  const setN = useAppStore((s) => s.setSimTxCount);
  const setResult = useAppStore((s) => s.setSimResult);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRun = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await runSimulation(n);
      setResult(res);
    } catch {
      setError("Simulation failed. Ensure backend is running.");
    } finally {
      setLoading(false);
    }
  };

  const presets = [10000, 50000, 100000, 500000];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-[var(--text)]">Monte Carlo Simulation</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Estimate recall and compute savings for current thresholds
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr,2fr]">
        {/* Configuration */}
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-5" style={{ boxShadow: "var(--shadow-sm)" }}>
          <div className="flex items-center gap-2">
            <FlaskConical size={14} className="text-[var(--brand)]" />
            <p className="text-sm font-semibold text-[var(--text)]">Configuration</p>
          </div>

          <div>
            <label className="text-xs font-medium text-[var(--muted)] uppercase tracking-wider">
              Transaction Count
            </label>
            <input
              type="number"
              min={1}
              max={1000000}
              step={1000}
              value={n}
              onChange={(e) => setN(Number(e.target.value))}
              className="mt-2 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-strong)] px-3 py-2.5 text-sm font-mono text-[var(--text)] outline-none transition-colors focus:border-[var(--brand)]"
            />
          </div>

          <div>
            <p className="text-xs text-[var(--muted)] mb-2">Quick presets</p>
            <div className="flex flex-wrap gap-2">
              {presets.map((preset) => (
                <button
                  key={preset}
                  onClick={() => setN(preset)}
                  className={[
                    "rounded-md border px-2.5 py-1 text-xs font-medium transition-all",
                    n === preset
                      ? "border-[var(--brand)] bg-[var(--brand-muted)] text-[var(--brand)]"
                      : "border-[var(--border)] bg-[var(--surface-strong)] text-[var(--text-secondary)] hover:border-[var(--brand)] hover:text-[var(--text)]",
                  ].join(" ")}
                >
                  {preset >= 1000 ? `${preset / 1000}K` : preset}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={handleRun}
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-white transition-all hover:bg-[var(--brand-hover)] disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                Running Simulation...
              </>
            ) : (
              <>
                <Play size={14} />
                Run Simulation
              </>
            )}
          </button>

          {error && (
            <div className="flex items-center gap-2 rounded-lg bg-[var(--danger-bg)] px-3 py-2 text-xs font-medium text-[var(--danger)]">
              <AlertCircle size={14} />
              {error}
            </div>
          )}
        </div>

        {/* Results */}
        <div className="space-y-4">
          {result ? (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <ResultCard
                  icon={Cpu}
                  label="Heavy Invocation"
                  value={`${(result.expected_heavy_percentage * 100).toFixed(3)}%`}
                  color="var(--info)"
                />
                <ResultCard
                  icon={TrendingUp}
                  label="Fraud Recall"
                  value={`${(result.estimated_recall * 100).toFixed(2)}%`}
                  color="var(--success)"
                />
                <ResultCard
                  icon={IndianRupee}
                  label="Cost Savings"
                  value={`${result.cost_savings_per_million.toLocaleString(undefined, { maximumFractionDigits: 0 })} units`}
                  color="var(--warning)"
                />
              </div>

              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5" style={{ boxShadow: "var(--shadow-sm)" }}>
                <p className="text-sm font-semibold text-[var(--text)] mb-3">Interpretation</p>
                <div className="space-y-2 text-[13px] text-[var(--text-secondary)] leading-relaxed">
                  <p>
                    With the current thresholds, approximately <strong>{(result.expected_heavy_percentage * 100).toFixed(3)}%</strong> of
                    transactions require the heavy model for classification.
                  </p>
                  <p>
                    The system achieves an estimated <strong>{(result.estimated_recall * 100).toFixed(2)}%</strong> fraud
                    recall while saving <strong>{result.cost_savings_per_million.toLocaleString()}</strong> compute units per million
                    transactions compared to a heavy-only baseline.
                  </p>
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-12 text-center">
              <FlaskConical size={32} className="text-[var(--muted)] mb-3" strokeWidth={1.5} />
              <p className="text-sm font-medium text-[var(--text)]">No simulation results</p>
              <p className="mt-1.5 max-w-sm text-xs text-[var(--muted)] leading-relaxed">
                Configure the transaction count and run a Monte Carlo simulation to estimate recall
                and compute savings for the current confidence thresholds.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SimulationPage;
