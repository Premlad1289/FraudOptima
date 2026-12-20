import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { PredictionResponse } from "../lib/api";
import { sendPrediction, sampleTransaction, toggleInjection } from "../lib/api";
import { useAppStore } from "../lib/store";
import { Play, Pause, AlertTriangle, CheckCircle2, Zap, XCircle, RotateCcw, Search, X, ShieldAlert } from "lucide-react";
import type { StreamRow } from "../lib/store";

type RouteType = PredictionResponse["route"];

const ROUTE_CONFIG: Record<RouteType, { label: string; color: string; bg: string; icon: typeof CheckCircle2 }> = {
  approve: { label: "APPROVE", color: "var(--success)", bg: "var(--success-bg)", icon: CheckCircle2 },
  heavy: { label: "HEAVY", color: "var(--info)", bg: "var(--info-bg)", icon: Zap },
  direct_fraud: { label: "FRAUD", color: "var(--danger)", bg: "var(--danger-bg)", icon: XCircle },
};

const RoutingFlowDiagram = ({ lastRoute, pulseKey }: { lastRoute: RouteType | null; pulseKey: number }) => {
  const getRouteColor = (route: RouteType | null) => {
    if (route === "approve") return "var(--success)";
    if (route === "heavy") return "var(--info)";
    if (route === "direct_fraud") return "var(--danger)";
    return "var(--border)";
  };

  const activeColor = getRouteColor(lastRoute);

  const activePathD =
    lastRoute === "approve"
      ? "M52 130 L108 130 M172 130 L244 130 M264 110 L264 72 L296 72"
      : lastRoute === "heavy"
        ? "M52 130 L108 130 M172 130 L244 130 M284 130 L296 130"
        : lastRoute === "direct_fraud"
          ? "M52 130 L108 130 M172 130 L244 130 M264 150 L264 188 L296 188"
          : "";

  return (
    <svg viewBox="-5 40 340 180" className="w-full h-full" style={{ overflow: "visible" }} fill="none">
      <defs>
        <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      {/* Base connector lines */}
      <path
        d="M52 130 L108 130 M172 130 L244 130 M264 110 L264 72 L296 72 M284 130 L296 130 M264 150 L264 188 L296 188"
        stroke="var(--border)"
        strokeWidth="1.5"
        strokeDasharray="4 4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Active path pulse */}
      <AnimatePresence>
        {lastRoute && pulseKey > 0 && (
          <motion.path
            key={`path-${pulseKey}`}
            d={activePathD}
            stroke={activeColor}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 1, filter: "url(#glow)" }}
            animate={{ pathLength: 1, opacity: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          />
        )}
      </AnimatePresence>

      {/* Transaction node */}
      <motion.circle
        key={`tx-${pulseKey}`}
        cx="32" cy="130" r="20"
        fill="var(--surface-strong)"
        stroke="var(--border)"
        strokeWidth="1.5"
        animate={{
          scale: pulseKey ? [1, 1.1, 1] : 1,
          stroke: pulseKey ? ["var(--border)", activeColor, "var(--border)"] : "var(--border)",
        }}
        transition={{ duration: 0.4 }}
      />
      <text x="32" y="134" textAnchor="middle" fill="var(--text)" fontSize="9" fontWeight="600">TX</text>
      <text x="32" y="166" textAnchor="middle" fill="var(--muted)" fontSize="8">Transaction</text>

      {/* Lightweight Model node */}
      <motion.rect
        key={`lw-${pulseKey}`}
        x="108" y="110" width="64" height="40" rx="8"
        fill="var(--surface-strong)"
        stroke="var(--border)"
        strokeWidth="1.5"
        animate={{
          scale: pulseKey ? [1, 1.05, 1] : 1,
          stroke: pulseKey ? ["var(--border)", activeColor, "var(--border)"] : "var(--border)",
        }}
        transition={{ duration: 0.4, delay: 0.1 }}
        style={{ transformOrigin: "140px 130px" }}
      />
      <text x="140" y="127" textAnchor="middle" fill="var(--text)" fontSize="8" fontWeight="600">Lightweight</text>
      <text x="140" y="139" textAnchor="middle" fill="var(--text)" fontSize="8" fontWeight="600">Model</text>
      <text x="140" y="166" textAnchor="middle" fill="var(--muted)" fontSize="8">Fast Scorer</text>

      {/* Confidence Gate (diamond) */}
      <motion.polygon
        key={`gate-${pulseKey}`}
        points="264,110 284,130 264,150 244,130"
        fill="var(--surface-strong)"
        stroke="var(--border)"
        strokeWidth="1.5"
        animate={{
          scale: pulseKey ? [1, 1.1, 1] : 1,
          stroke: pulseKey ? ["var(--border)", activeColor, "var(--border)"] : "var(--border)",
        }}
        transition={{ duration: 0.4, delay: 0.2 }}
        style={{ transformOrigin: "264px 130px" }}
      />
      <text x="264" y="134" textAnchor="middle" fill="var(--text)" fontSize="7.5" fontWeight="600">Gate</text>
      <text x="264" y="168" textAnchor="middle" fill="var(--muted)" fontSize="8">Confidence</text>

      {/* Approve outcome */}
      <motion.circle
        key={`out-approve-${pulseKey}`}
        cx="308" cy="72" r="14"
        fill={lastRoute === "approve" ? "var(--success-bg)" : "var(--surface-strong)"}
        stroke={lastRoute === "approve" ? "var(--success)" : "var(--border)"}
        strokeWidth="1.5"
        animate={lastRoute === "approve" && pulseKey ? { scale: [1, 1.25, 1] } : {}}
        transition={{ duration: 0.5, delay: 0.3 }}
      />
      <text x="308" y="76" textAnchor="middle" fill={lastRoute === "approve" ? "var(--success)" : "var(--text)"} fontSize="12" fontWeight="700">✓</text>
      <text x="308" y="96" textAnchor="middle" fill="var(--muted)" fontSize="8" fontWeight="600">Approve</text>

      {/* Heavy outcome */}
      <motion.circle
        key={`out-heavy-${pulseKey}`}
        cx="308" cy="130" r="14"
        fill={lastRoute === "heavy" ? "var(--info-bg)" : "var(--surface-strong)"}
        stroke={lastRoute === "heavy" ? "var(--info)" : "var(--border)"}
        strokeWidth="1.5"
        animate={lastRoute === "heavy" && pulseKey ? { scale: [1, 1.25, 1] } : {}}
        transition={{ duration: 0.5, delay: 0.3 }}
      />
      <g transform="translate(298, 120)" className={lastRoute === "heavy" ? "text-[var(--info)]" : "text-[var(--text)]"}>
        <Zap size={20} />
      </g>
      <text x="308" y="154" textAnchor="middle" fill="var(--muted)" fontSize="8" fontWeight="600">Heavy</text>

      {/* Direct Fraud outcome */}
      <motion.circle
        key={`out-fraud-${pulseKey}`}
        cx="308" cy="188" r="14"
        fill={lastRoute === "direct_fraud" ? "var(--danger-bg)" : "var(--surface-strong)"}
        stroke={lastRoute === "direct_fraud" ? "var(--danger)" : "var(--border)"}
        strokeWidth="1.5"
        animate={lastRoute === "direct_fraud" && pulseKey ? { scale: [1, 1.25, 1] } : {}}
        transition={{ duration: 0.5, delay: 0.3 }}
      />
      <text x="308" y="192" textAnchor="middle" fill={lastRoute === "direct_fraud" ? "var(--danger)" : "var(--text)"} fontSize="12" fontWeight="700">✕</text>
      <text x="308" y="212" textAnchor="middle" fill="var(--muted)" fontSize="8" fontWeight="600">Fraud</text>
    </svg>
  );
};

const LiveStreamPage = () => {
  const rows = useAppStore((s) => s.streamRows);
  const streamStats = useAppStore((s) => s.streamStats);
  const lastRoute = useAppStore((s) => s.lastRoute);
  const injectFraud = useAppStore((s) => s.injectFraud);
  const pushStreamRow = useAppStore((s) => s.pushStreamRow);
  const setLastRoute = useAppStore((s) => s.setLastRoute);
  const setInjectFraud = useAppStore((s) => s.setInjectFraud);
  const resetStreamStats = useAppStore((s) => s.resetStreamStats);

  const [running, setRunning] = useState(true);
  const [lastTxKey, setLastTxKey] = useState<number>(0);
  const [selectedRow, setSelectedRow] = useState<StreamRow | null>(null);

  const handleToggleInjection = async () => {
    const newValue = !injectFraud;
    setInjectFraud(newValue);
    try {
      await toggleInjection(newValue);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!running) return;

    const interval = setInterval(async () => {
      try {
        const tx = await sampleTransaction();
        const response = await sendPrediction({
          step: tx.step,
          type: tx.type,
          amount: tx.amount,
          oldbalanceOrg: tx.oldbalanceOrg,
          newbalanceOrig: tx.newbalanceOrig,
          oldbalanceDest: tx.oldbalanceDest,
          newbalanceDest: tx.newbalanceDest,
        });

        setLastRoute(response.route);
        setLastTxKey(Date.now());

        pushStreamRow({
          amount: tx.amount,
          light_prob: response.light_prob,
          route: response.route,
          latency_ms: response.latency_ms,
          location: tx.location,
          explanations: response.explanations,
        });
      } catch {
        // ignore
      }
    }, 500);

    return () => clearInterval(interval);
  }, [running, pushStreamRow, setLastRoute]);

  const total = streamStats.totalProcessed || 1;
  const approvePct = (streamStats.approveCount / total) * 100;
  const heavyPct = (streamStats.heavyInvocations / total) * 100;
  const directPct = (streamStats.directFraudCount / total) * 100;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[var(--text)]">Live Stream</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">Real-time transaction processing feed</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text)]">
            <input
              type="checkbox"
              checked={injectFraud}
              onChange={handleToggleInjection}
            />
            <AlertTriangle size={14} className="text-[var(--warning)]" />
            Adversarial
          </label>
          <button
            onClick={() => resetStreamStats()}
            className="flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-all hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
          >
            <RotateCcw size={12} />
            Reset
          </button>
          <button
            onClick={() => setRunning((v) => !v)}
            className="flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-3 py-1.5 text-xs font-semibold text-white transition-all hover:bg-[var(--brand-hover)]"
          >
            {running ? <Pause size={12} /> : <Play size={12} />}
            {running ? "Pause" : "Resume"}
          </button>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Approved", value: `${approvePct.toFixed(1)}%`, sub: `${streamStats.approveCount} txns`, color: "var(--success)" },
          { label: "Heavy Model", value: `${heavyPct.toFixed(2)}%`, sub: `${streamStats.heavyInvocations} routed`, color: "var(--info)" },
          { label: "Fraud Blocked", value: `${directPct.toFixed(2)}%`, sub: `${streamStats.directFraudCount} blocked`, color: "var(--danger)" },
        ].map((card) => (
          <div key={card.label} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" style={{ boxShadow: "var(--shadow-sm)" }}>
            <div className="flex items-center gap-2 mb-2">
              <div className="h-2 w-2 rounded-full" style={{ background: card.color }} />
              <span className="text-xs font-medium text-[var(--muted)] uppercase tracking-wider">{card.label}</span>
            </div>
            <p className="text-2xl font-semibold tracking-tight text-[var(--text)]">{card.value}</p>
            <p className="mt-0.5 text-xs text-[var(--muted)]">{card.sub}</p>
          </div>
        ))}
      </div>

      {/* Main content grid */}
      <div className="grid gap-5 lg:grid-cols-[2fr,1fr]">
        {/* Transaction table */}
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden" style={{ boxShadow: "var(--shadow-sm)" }}>
          <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
            <p className="text-sm font-semibold text-[var(--text)]">Transactions</p>
            <div className="flex items-center gap-2">
              {running && (
                <span className="flex items-center gap-1.5 text-xs text-[var(--success)]">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--success)] opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--success)]" />
                  </span>
                  Live
                </span>
              )}
              <span className="text-xs text-[var(--muted)]">{streamStats.totalProcessed} total</span>
            </div>
          </div>
          <div className="max-h-[440px] overflow-y-auto">
            <table className="w-full text-[13px]">
              <thead className="sticky top-0 z-10 bg-[var(--surface-strong)] text-xs text-[var(--muted)]">
                <tr>
                  <th className="px-4 py-2.5 text-left font-medium">ID</th>
                  <th className="px-4 py-2.5 text-right font-medium">Amount</th>
                  <th className="px-4 py-2.5 text-right font-medium">Score</th>
                  <th className="px-4 py-2.5 text-center font-medium">Route</th>
                  <th className="px-4 py-2.5 text-right font-medium">Latency</th>
                  <th className="px-4 py-2.5 text-center font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const config = ROUTE_CONFIG[row.route];
                  const Icon = config.icon;
                  return (
                    <tr
                      key={row.id}
                      className="border-t border-[var(--border-subtle)] transition-colors hover:bg-[var(--surface-hover)]"
                    >
                      <td className="px-4 py-2.5 text-[var(--muted)] font-mono text-xs">{row.id}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        ₹{row.amount.toLocaleString(undefined, { maximumFractionDigits: 2, minimumFractionDigits: 2 })}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                        {row.light_prob.toFixed(4)}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <span
                          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold"
                          style={{ background: config.bg, color: config.color }}
                        >
                          <Icon size={10} strokeWidth={2.5} />
                          {config.label}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                        {row.latency_ms.toFixed(2)}<span className="text-[var(--muted)]"> ms</span>
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <button
                          onClick={() => setSelectedRow(row)}
                          className="inline-flex items-center justify-center rounded p-1 text-[var(--muted)] transition-colors hover:bg-[var(--surface-strong)] hover:text-[var(--text)]"
                          title="Inspect Transaction"
                        >
                          <Search size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-16 text-center text-sm text-[var(--muted)]">
                      Waiting for transactions...
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Routing flow panel */}
        <div className="flex flex-col rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden" style={{ boxShadow: "var(--shadow-sm)" }}>
          <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
            <p className="text-sm font-semibold text-[var(--text)]">Routing Flow</p>
            {lastRoute && (
              <span
                className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold"
                style={{
                  background: ROUTE_CONFIG[lastRoute].bg,
                  color: ROUTE_CONFIG[lastRoute].color,
                }}
              >
                {ROUTE_CONFIG[lastRoute].label}
              </span>
            )}
          </div>
          <div className="flex-1 flex items-center justify-center p-4 min-h-[220px]">
            <RoutingFlowDiagram lastRoute={lastRoute} pulseKey={lastTxKey} />
          </div>
          <div className="grid grid-cols-3 gap-2 border-t border-[var(--border)] p-3">
            {[
              { label: "Approve", pct: approvePct, color: "var(--success)" },
              { label: "Heavy", pct: heavyPct, color: "var(--info)" },
              { label: "Fraud", pct: directPct, color: "var(--danger)" },
            ].map((item) => (
              <div key={item.label} className="rounded-lg bg-[var(--surface-strong)] px-2.5 py-2 text-center">
                <p className="text-[10px] font-medium text-[var(--muted)] uppercase tracking-wider">{item.label}</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums" style={{ color: item.color }}>
                  {item.pct.toFixed(1)}%
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Inspection Modal */}
      <AnimatePresence>
        {selectedRow && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
              onClick={() => setSelectedRow(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-strong)] px-6 py-4">
                <div className="flex items-center gap-3">
                  <ShieldAlert size={20} className={selectedRow.route === 'direct_fraud' ? 'text-[var(--danger)]' : 'text-[var(--info)]'} />
                  <h3 className="text-lg font-semibold text-[var(--text)]">Threat Intelligence Report</h3>
                </div>
                <button
                  onClick={() => setSelectedRow(null)}
                  className="rounded-full p-1.5 text-[var(--muted)] transition-colors hover:bg-[var(--border-subtle)] hover:text-[var(--text)]"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-6">
                <div className="grid gap-6 md:grid-cols-2">
                  {/* Transaction Metadata */}
                  <div className="space-y-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">Transaction Profile</h4>
                    <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-strong)] p-4 text-sm">
                      <div className="flex justify-between">
                        <span className="text-[var(--muted)]">ID</span>
                        <span className="font-mono text-[var(--text)]">{selectedRow.id}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--muted)]">Amount</span>
                        <span className="font-mono text-[var(--text)]">₹{selectedRow.amount.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--muted)]">Routing Decision</span>
                        <span className="font-semibold" style={{ color: ROUTE_CONFIG[selectedRow.route].color }}>
                          {ROUTE_CONFIG[selectedRow.route].label}
                        </span>
                      </div>
                    </div>

                    <h4 className="pt-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">Geographic Origin</h4>
                    <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-strong)] p-4 text-sm">
                      {selectedRow.location ? (
                        <>
                          <div className="flex justify-between">
                            <span className="text-[var(--muted)]">IP Address</span>
                            <span className="font-mono text-[var(--text)]">{selectedRow.location.ip_address}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[var(--muted)]">Location</span>
                            <span className="text-[var(--text)]">{selectedRow.location.city}, {selectedRow.location.country}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[var(--muted)]">Coordinates</span>
                            <span className="font-mono text-xs text-[var(--text-secondary)]">{selectedRow.location.lat.toFixed(4)}, {selectedRow.location.lng.toFixed(4)}</span>
                          </div>
                        </>
                      ) : (
                        <p className="text-xs text-[var(--muted)]">Location data unavailable</p>
                      )}
                    </div>
                  </div>

                  {/* Feature Explainability (SHAP) */}
                  <div className="space-y-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">Feature Impact (SHAP)</h4>
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-strong)] p-4">
                      {selectedRow.explanations && selectedRow.explanations.length > 0 ? (
                        <div className="space-y-4">
                          {selectedRow.explanations.map((exp, i) => (
                            <div key={i} className="space-y-1.5">
                              <div className="flex justify-between text-xs">
                                <span className="font-medium text-[var(--text)]">{exp.feature}</span>
                                <span className="font-mono text-[var(--danger)]">+{exp.importance.toFixed(2)}</span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface)]">
                                <div
                                  className="h-full rounded-full bg-[var(--danger)]"
                                  style={{ width: `${Math.min(100, exp.importance * 100)}%` }}
                                />
                              </div>
                              <p className="text-[11px] text-[var(--muted)]">{exp.description}</p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="flex h-32 items-center justify-center text-center text-sm text-[var(--muted)]">
                          <p>Transaction conforms to normal behavior patterns.<br/>No suspicious features detected.</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default LiveStreamPage;
