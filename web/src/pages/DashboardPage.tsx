import { useEffect } from "react";
import { fetchStats, runSimulation, sampleTransaction, sendPrediction } from "../lib/api";
import { useAppStore } from "../lib/store";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  CartesianGrid,
  Legend,
  ReferenceLine,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import {
  Activity,
  Cpu,
  Clock,
  Crosshair,
  BookOpen,
} from "lucide-react";

const PIE_COLORS = ["#10b981", "#f59e0b", "#ef4444"];

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[rank];
}

const StatCard = ({
  icon: Icon,
  label,
  value,
  subtitle,
  accent,
}: {
  icon: typeof Activity;
  label: string;
  value: string;
  subtitle: string;
  accent?: string;
}) => (
  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" style={{ boxShadow: "var(--shadow-sm)" }}>
    <div className="flex items-center gap-2 mb-3">
      <div
        className="flex h-7 w-7 items-center justify-center rounded-lg"
        style={{ background: accent || "var(--brand-muted)", color: accent ? "white" : "var(--brand)" }}
      >
        <Icon size={14} strokeWidth={2.5} />
      </div>
      <span className="text-xs font-medium text-[var(--muted)] uppercase tracking-wider">{label}</span>
    </div>
    <p className="text-2xl font-semibold tracking-tight text-[var(--text)]">{value}</p>
    <p className="mt-1 text-xs text-[var(--muted)]">{subtitle}</p>
  </div>
);

const ChartCard = ({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) => (
  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5" style={{ boxShadow: "var(--shadow-sm)" }}>
    <div className="mb-4 flex items-center justify-between">
      <p className="text-sm font-semibold text-[var(--text)]">{title}</p>
      {subtitle && <p className="text-xs text-[var(--muted)]">{subtitle}</p>}
    </div>
    {children}
  </div>
);

const InfoRow = ({ label, value }: { label: string; value: string }) => (
  <div className="flex items-center justify-between py-1.5">
    <span className="text-[13px] text-[var(--text-secondary)]">{label}</span>
    <span className="text-[13px] font-mono font-medium text-[var(--text)]">{value}</span>
  </div>
);

const DashboardPage = () => {
  const stats = useAppStore((s) => s.stats);
  const simulation = useAppStore((s) => s.simulation);
  const latencySeries = useAppStore((s) => s.latencySeries);
  const setStats = useAppStore((s) => s.setStats);
  const setSimulation = useAppStore((s) => s.setSimulation);
  const pushLatency = useAppStore((s) => s.pushLatency);

  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const [s, tx] = await Promise.all([fetchStats(), sampleTransaction()]);
        const prediction = await sendPrediction({
          step: tx.step,
          type: tx.type,
          amount: tx.amount,
          oldbalanceOrg: tx.oldbalanceOrg,
          newbalanceOrig: tx.newbalanceOrig,
          oldbalanceDest: tx.oldbalanceDest,
          newbalanceDest: tx.newbalanceDest,
        });
        setStats(s);

        if (typeof prediction.latency_ms === "number") {
          pushLatency(prediction.latency_ms);
        }
      } catch {
        // ignore polling errors for dashboard
      }
    }, 1500);

    return () => clearInterval(interval);
  }, [setStats, pushLatency]);

  useEffect(() => {
    if (simulation) return; // already have cached data
    (async () => {
      try {
        const sim = await runSimulation(20000);
        setSimulation(sim);
      } catch {
        // optional simulation
      }
    })();
  }, [simulation, setSimulation]);

  const heavyPct = stats ? stats.heavy_percentage * 100 : 0;
  const expectedHeavyPct = simulation ? simulation.expected_heavy_percentage * 100 : 0;
  const computeReductionPct = stats ? stats.compute_reduction_estimate * 100 : 0;
  const directFraudPct = stats ? stats.direct_fraud_percentage * 100 : 0;
  const approvePct = stats ? stats.approve_percentage * 100 : 0;
  const latencyValues = latencySeries.map((point) => point.latency);
  const recentLatencyAvg =
    latencyValues.length > 0
      ? latencyValues.reduce((acc, value) => acc + value, 0) / latencyValues.length
      : 0;
  const p50 = percentile(latencyValues, 50);
  const p95 = percentile(latencyValues, 95);
  const latencyVariance =
    latencyValues.length > 0
      ? latencyValues.reduce((acc, value) => acc + (value - recentLatencyAvg) ** 2, 0) /
        latencyValues.length
      : 0;
  const latencyStd = Math.sqrt(latencyVariance);
  const heavyGap = heavyPct - expectedHeavyPct;
  const baselinePerMillion = 20_000_000;
  const estimatedSavingsPerMillion = simulation?.cost_savings_per_million ?? 0;
  const estimatedCurrentCostPerMillion = Math.max(0, baselinePerMillion - estimatedSavingsPerMillion);

  const pieData = [
    { name: "Approve", value: approvePct },
    { name: "Heavy", value: heavyPct },
    { name: "Direct Fraud", value: directFraudPct },
  ];
  const economicsData = [
    { name: "Baseline", cost: baselinePerMillion },
    { name: "Optimized", cost: estimatedCurrentCostPerMillion },
  ];

  const tooltipStyle = {
    backgroundColor: "var(--surface)",
    borderColor: "var(--border)",
    borderRadius: 8,
    fontSize: 12,
    color: "var(--text)",
    boxShadow: "var(--shadow-md)",
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-[var(--text)]">Dashboard</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">Real-time system performance overview</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={Crosshair}
          label="Fraud Recall"
          value={simulation ? `${(simulation.estimated_recall * 100).toFixed(2)}%` : "--"}
          subtitle="Monte Carlo estimate"
        />
        <StatCard
          icon={Activity}
          label="Heavy Invocation"
          value={`${heavyPct ? heavyPct.toFixed(3) : "0.000"}%`}
          subtitle="Selective specialist usage"
        />
        <StatCard
          icon={Cpu}
          label="Compute Saved"
          value={`${computeReductionPct ? computeReductionPct.toFixed(2) : "0.00"}%`}
          subtitle="vs. heavy-only baseline"
        />
        <StatCard
          icon={Clock}
          label="Avg Latency"
          value={typeof stats?.avg_latency === "number" ? `${stats.avg_latency.toFixed(2)} ms` : "-- ms"}
          subtitle="End-to-end pipeline"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard title="Routing Distribution" subtitle="Approve · Heavy · Fraud">
          <div className="h-56 min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={3}
                  strokeWidth={0}
                >
                  {pieData.map((_, index) => (
                    <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
                <Legend
                  verticalAlign="bottom"
                  iconType="circle"
                  iconSize={8}
                  formatter={(value: string) => (
                    <span style={{ color: "var(--text-secondary)", fontSize: 12 }}>{value}</span>
                  )}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Inference Latency" subtitle="Recent samples">
          <div className="h-56 min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart data={latencySeries}>
                <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                <XAxis dataKey="index" hide />
                <YAxis domain={["auto", "auto"]} tick={{ fill: "var(--muted)", fontSize: 10 }} width={40} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="latency"
                  stroke="var(--brand)"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 3, fill: "var(--brand)" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <ChartCard title="Latency Stats">
          <div className="space-y-0.5 divide-y divide-[var(--border-subtle)]">
            <InfoRow label="P50" value={`${p50.toFixed(2)} ms`} />
            <InfoRow label="P95" value={`${p95.toFixed(2)} ms`} />
            <InfoRow label="Std. Dev." value={`${latencyStd.toFixed(2)} ms`} />
            <InfoRow label="Window" value={`${latencyValues.length} samples`} />
          </div>
        </ChartCard>

        <ChartCard title="Gating Calibration">
          <div className="space-y-0.5 divide-y divide-[var(--border-subtle)]">
            <InfoRow label="Observed Heavy" value={`${heavyPct.toFixed(3)}%`} />
            <InfoRow label="Expected Heavy" value={simulation ? `${expectedHeavyPct.toFixed(3)}%` : "--"} />
            <InfoRow
              label="Drift"
              value={simulation ? `${heavyGap >= 0 ? "+" : ""}${heavyGap.toFixed(3)} pp` : "--"}
            />
            <InfoRow
              label="Est. Recall"
              value={simulation ? `${(simulation.estimated_recall * 100).toFixed(2)}%` : "--"}
            />
          </div>
        </ChartCard>

        <ChartCard title="Method Card">
          <div className="space-y-3 text-[13px]">
            <p className="text-[var(--text-secondary)] leading-relaxed">
              Dual-model confidence-gated routing for fraud detection.
            </p>
            <div className="space-y-1.5 rounded-lg bg-[var(--surface-strong)] p-3 font-mono text-xs text-[var(--muted)]">
              <p>route = approve if p &lt; low</p>
              <p>route = fraud if p &gt; high</p>
              <p>route = heavy otherwise</p>
            </div>
          </div>
        </ChartCard>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard title="Cost Comparison" subtitle="Per million transactions">
          <div className="h-56 min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={economicsData} barCategoryGap="30%">
                <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                <XAxis dataKey="name" tick={{ fill: "var(--text-secondary)", fontSize: 12 }} />
                <YAxis tick={{ fill: "var(--muted)", fontSize: 10 }} width={65} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="cost" fill="var(--brand)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Latency vs. Running Mean" subtitle="Online monitoring">
          <div className="h-56 min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart data={latencySeries}>
                <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                <XAxis dataKey="index" hide />
                <YAxis domain={["auto", "auto"]} tick={{ fill: "var(--muted)", fontSize: 10 }} width={40} />
                <Tooltip contentStyle={tooltipStyle} />
                <ReferenceLine
                  y={recentLatencyAvg}
                  stroke="var(--warning)"
                  strokeDasharray="4 4"
                  ifOverflow="extendDomain"
                  label={{ value: "μ", fill: "var(--warning)", fontSize: 11, fontWeight: 600 }}
                />
                <Line type="monotone" dataKey="latency" stroke="var(--brand)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5" style={{ boxShadow: "var(--shadow-sm)" }}>
        <div className="flex items-center gap-2 mb-3">
          <BookOpen size={14} className="text-[var(--muted)]" />
          <p className="text-sm font-semibold text-[var(--text)]">Research Notes</p>
        </div>
        <div className="grid gap-4 text-[13px] text-[var(--text-secondary)] leading-relaxed md:grid-cols-2">
          <p>
            The system approximates selective classification by abstaining to a heavy model in a
            confidence band, reducing expected compute while maintaining recall.
          </p>
          <p>
            Current operational estimate: <strong>{computeReductionPct.toFixed(2)}%</strong> compute reduction and{" "}
            <strong>{simulation ? `${(simulation.estimated_recall * 100).toFixed(2)}%` : "--"}</strong> fraud recall.
          </p>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
