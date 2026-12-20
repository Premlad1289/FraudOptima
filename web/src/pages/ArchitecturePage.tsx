import { motion } from "framer-motion";

const nodes = [
  { id: "tx", label: "Transaction", sub: "Input", x: 80, y: 150, color: "var(--text-secondary)" },
  { id: "light", label: "Lightweight", sub: "LightGBM", x: 260, y: 150, color: "var(--brand)" },
  { id: "gate", label: "Confidence Gate", sub: "Threshold Router", x: 460, y: 150, color: "var(--warning)" },
  { id: "approve", label: "Approve", sub: "Low Risk", x: 660, y: 60, color: "var(--success)" },
  { id: "heavy", label: "Heavy Model", sub: "PyTorch NN", x: 660, y: 150, color: "var(--info)" },
  { id: "fraud", label: "Direct Fraud", sub: "High Risk", x: 660, y: 240, color: "var(--danger)" },
];

const edges = [
  { from: "tx", to: "light" },
  { from: "light", to: "gate" },
  { from: "gate", to: "approve", label: "p < low" },
  { from: "gate", to: "heavy", label: "uncertain" },
  { from: "gate", to: "fraud", label: "p > high" },
];

const getNodeCenter = (id: string) => {
  const n = nodes.find((n) => n.id === id);
  return n ? { x: n.x, y: n.y } : { x: 0, y: 0 };
};

const ArchitecturePage = () => {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-[var(--text)]">Architecture</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Confidence-calibrated dual-model routing pipeline
        </p>
      </div>

      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden" style={{ boxShadow: "var(--shadow-sm)" }}>
        <div className="overflow-x-auto p-6">
          <svg viewBox="0 20 760 260" className="w-full min-w-[600px]" style={{ maxHeight: 340 }} fill="none">
            {/* Edges */}
            {edges.map((edge, i) => {
              const from = getNodeCenter(edge.from);
              const to = getNodeCenter(edge.to);

              const fromX = from.x + 70;
              const toX = to.x - 70;
              const midX = (fromX + toX) / 2;

              const d =
                from.y === to.y
                  ? `M${fromX} ${from.y} L${toX} ${to.y}`
                  : `M${fromX} ${from.y} C${midX} ${from.y} ${midX} ${to.y} ${toX} ${to.y}`;

              return (
                <g key={`edge-${i}`}>
                  <motion.path
                    d={d}
                    stroke="var(--border)"
                    strokeWidth="1.5"
                    strokeDasharray="6 4"
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{ duration: 0.8, delay: 0.2 + i * 0.1, ease: "easeOut" }}
                  />
                  {edge.label && (
                    <motion.text
                      x={midX}
                      y={from.y === to.y ? from.y - 10 : (from.y + to.y) / 2 + (to.y > from.y ? -4 : 4)}
                      textAnchor="middle"
                      fill="var(--muted)"
                      fontSize="9"
                      fontWeight="500"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.6 + i * 0.1 }}
                    >
                      {edge.label}
                    </motion.text>
                  )}
                </g>
              );
            })}

            {/* Nodes */}
            {nodes.map((node, i) => (
              <motion.g
                key={node.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: i * 0.08, ease: "easeOut" }}
              >
                <rect
                  x={node.x - 65}
                  y={node.y - 28}
                  width="130"
                  height="56"
                  rx="10"
                  fill="var(--surface-strong)"
                  stroke="var(--border)"
                  strokeWidth="1.5"
                />
                <line
                  x1={node.x - 65}
                  y1={node.y - 28}
                  x2={node.x - 65}
                  y2={node.y + 28}
                  stroke={node.color}
                  strokeWidth="3"
                  strokeLinecap="round"
                  rx="10"
                  style={{ clipPath: `inset(0 0 0 0 round 10px 0 0 10px)` }}
                />
                <rect
                  x={node.x - 65}
                  y={node.y - 28}
                  width="3"
                  height="56"
                  rx="1.5"
                  fill={node.color}
                />
                <text x={node.x} y={node.y - 4} textAnchor="middle" fill="var(--text)" fontSize="11" fontWeight="600">
                  {node.label}
                </text>
                <text x={node.x} y={node.y + 14} textAnchor="middle" fill="var(--muted)" fontSize="9">
                  {node.sub}
                </text>
              </motion.g>
            ))}
          </svg>
        </div>
      </div>

      {/* Details */}
      <div className="grid gap-5 md:grid-cols-3">
        {[
          {
            title: "Lightweight Model",
            desc: "LightGBM classifier providing fast probability scores. Handles the vast majority of transactions with sub-millisecond inference.",
            color: "var(--brand)",
          },
          {
            title: "Confidence Gate",
            desc: "Threshold-based router that classifies transactions into three zones: auto-approve, uncertain (routed to heavy), and direct fraud.",
            color: "var(--warning)",
          },
          {
            title: "Heavy Model",
            desc: "PyTorch neural network for high-accuracy classification. Only invoked for ambiguous cases, reducing overall compute by 95%+.",
            color: "var(--info)",
          },
        ].map((card) => (
          <div
            key={card.title}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5"
            style={{ boxShadow: "var(--shadow-sm)" }}
          >
            <div className="flex items-center gap-2 mb-2">
              <div className="h-2 w-2 rounded-full" style={{ background: card.color }} />
              <p className="text-sm font-semibold text-[var(--text)]">{card.title}</p>
            </div>
            <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">{card.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ArchitecturePage;
