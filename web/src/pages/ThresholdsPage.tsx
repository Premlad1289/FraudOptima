import { useEffect, useState } from "react";
import { fetchStats, updateThresholds } from "../lib/api";
import type { ThresholdsResponse } from "../lib/api";
import { useAppStore } from "../lib/store";
import { Save, AlertCircle, TrendingDown, IndianRupee, ArrowDown } from "lucide-react";

const ThresholdsPage = () => {
  const low = useAppStore((s) => s.thresholdLow);
  const high = useAppStore((s) => s.thresholdHigh);
  const setLow = useAppStore((s) => s.setThresholdLow);
  const setHigh = useAppStore((s) => s.setThresholdHigh);

  const [savingPreview, setSavingPreview] = useState<string>("--");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const stats = await fetchStats();
        const heavyPct = stats.heavy_percentage;
        const cLight = 1;
        const cHeavy = 20;
        const multiCost = cLight + heavyPct * cHeavy;
        const baseline = cHeavy;
        const reduction = 1 - multiCost / baseline;
        setSavingPreview((reduction * 100).toFixed(2) + "%");
      } catch {
        // ignore
      }
    })();
  }, []);

  const handleSave = async () => {
    setError(null);
    setSaving(true);
    setSaved(false);
    try {
      const payloadLow = Number(low);
      const payloadHigh = Number(high);
      const res: ThresholdsResponse = await updateThresholds(payloadLow, payloadHigh);
      setLow(res.low);
      setHigh(res.high);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      setError("Failed to update thresholds. Ensure LOW < HIGH and both in [0, 1].");
    } finally {
      setSaving(false);
    }
  };

  // Compute the zone percentages for the visual bar
  const lowPct = (low / 1) * 100;
  const highPct = (high / 1) * 100;
  const middlePct = highPct - lowPct;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-[var(--text)]">Threshold Control</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Configure confidence-gated routing boundaries
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[3fr,2fr]">
        {/* Controls */}
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-6" style={{ boxShadow: "var(--shadow-sm)" }}>
          {/* Zone visualization */}
          <div>
            <p className="text-xs font-medium text-[var(--muted)] uppercase tracking-wider mb-3">Routing Zones</p>
            <div className="flex h-8 w-full overflow-hidden rounded-lg border border-[var(--border)]">
              <div
                className="flex items-center justify-center text-[10px] font-semibold transition-all duration-300"
                style={{ width: `${lowPct}%`, background: "var(--success-bg)", color: "var(--success)", minWidth: lowPct > 2 ? 'auto' : 0 }}
              >
                {lowPct > 5 && "Approve"}
              </div>
              <div
                className="flex items-center justify-center text-[10px] font-semibold border-x border-[var(--border)] transition-all duration-300"
                style={{ width: `${middlePct}%`, background: "var(--info-bg)", color: "var(--info)" }}
              >
                Heavy
              </div>
              <div
                className="flex items-center justify-center text-[10px] font-semibold transition-all duration-300"
                style={{ width: `${100 - highPct}%`, background: "var(--danger-bg)", color: "var(--danger)" }}
              >
                Fraud
              </div>
            </div>
          </div>

          {/* LOW threshold */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="flex items-center gap-2 text-[13px] font-medium text-[var(--text)]">
                <ArrowDown size={14} className="text-[var(--success)]" />
                Low Threshold
              </label>
              <span className="rounded-md bg-[var(--surface-strong)] px-2 py-0.5 font-mono text-xs font-medium text-[var(--text)]">
                {low.toFixed(3)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={0.05}
              step={0.001}
              value={low}
              onChange={(e) => setLow(Number(e.target.value))}
              className="w-full"
            />
            <p className="mt-1.5 text-xs text-[var(--muted)]">
              Transactions with probability below this are auto-approved
            </p>
          </div>

          {/* HIGH threshold */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="flex items-center gap-2 text-[13px] font-medium text-[var(--text)]">
                <AlertCircle size={14} className="text-[var(--danger)]" />
                High Threshold
              </label>
              <span className="rounded-md bg-[var(--surface-strong)] px-2 py-0.5 font-mono text-xs font-medium text-[var(--text)]">
                {high.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={0.99}
              step={0.01}
              value={high}
              onChange={(e) => setHigh(Number(e.target.value))}
              className="w-full"
            />
            <p className="mt-1.5 text-xs text-[var(--muted)]">
              Transactions with probability above this are flagged as direct fraud
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-2 rounded-lg bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-[var(--brand-hover)] disabled:opacity-60"
            >
              <Save size={14} />
              {saving ? "Updating..." : "Apply Thresholds"}
            </button>
            {saved && (
              <span className="text-xs font-medium text-[var(--success)]">✓ Saved</span>
            )}
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-lg bg-[var(--danger-bg)] px-3 py-2 text-xs font-medium text-[var(--danger)]">
              <AlertCircle size={14} />
              {error}
            </div>
          )}
        </div>

        {/* Cost model */}
        <div className="space-y-4">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5" style={{ boxShadow: "var(--shadow-sm)" }}>
            <div className="flex items-center gap-2 mb-4">
              <IndianRupee size={14} className="text-[var(--brand)]" />
              <p className="text-sm font-semibold text-[var(--text)]">Cost Model</p>
            </div>
            <div className="space-y-0.5 divide-y divide-[var(--border-subtle)]">
              <div className="flex items-center justify-between py-2">
                <span className="text-[13px] text-[var(--text-secondary)]">C<sub>light</sub></span>
                <span className="font-mono text-[13px] font-medium text-[var(--text)]">1 unit</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-[13px] text-[var(--text-secondary)]">C<sub>heavy</sub></span>
                <span className="font-mono text-[13px] font-medium text-[var(--text)]">20 units</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-[13px] text-[var(--text-secondary)]">Baseline (all heavy)</span>
                <span className="font-mono text-[13px] font-medium text-[var(--text)]">20M / 1M tx</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5" style={{ boxShadow: "var(--shadow-sm)" }}>
            <div className="flex items-center gap-2 mb-4">
              <TrendingDown size={14} className="text-[var(--success)]" />
              <p className="text-sm font-semibold text-[var(--text)]">Estimated Savings</p>
            </div>
            <p className="text-3xl font-semibold text-[var(--success)]">{savingPreview}</p>
            <p className="mt-1.5 text-xs text-[var(--muted)]">compute reduction vs. heavy-only baseline</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ThresholdsPage;
