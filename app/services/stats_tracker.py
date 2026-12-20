from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from typing import Dict

from app.core.config import Settings


@dataclass
class StatsTracker:
    settings: Settings
    total_requests: int = 0
    heavy_invocations: int = 0
    total_latency_ms: float = 0.0
    route_counts: Dict[str, int] = field(
        default_factory=lambda: {"approve": 0, "direct_fraud": 0, "heavy": 0}
    )

    def __post_init__(self) -> None:
        self._lock = asyncio.Lock()

    async def record(
        self,
        route: str,
        latency_ms: float,
    ) -> None:
        async with self._lock:
            self.total_requests += 1
            self.total_latency_ms += latency_ms
            if route == "heavy":
                self.heavy_invocations += 1
            if route in self.route_counts:
                self.route_counts[route] += 1

    async def snapshot(self) -> Dict[str, float]:
        async with self._lock:
            if self.total_requests == 0:
                heavy_percentage = 0.0
                avg_latency = 0.0
            else:
                heavy_percentage = self.heavy_invocations / self.total_requests
                avg_latency = self.total_latency_ms / self.total_requests

            # Cost model:
            #   Multi-tier cost per tx = C_light + p_heavy * C_heavy
            #   Baseline heavy-only cost per tx = C_heavy
            #   Compute reduction = 1 - (multi / baseline)
            c_light = self.settings.c_light
            c_heavy = self.settings.c_heavy

            if c_heavy <= 0:
                compute_reduction = 0.0
            else:
                multi_tier_cost = c_light + heavy_percentage * c_heavy
                baseline_cost = c_heavy
                compute_reduction = 1.0 - (multi_tier_cost / baseline_cost)

            approve_pct = (
                self.route_counts["approve"] / self.total_requests
                if self.total_requests > 0
                else 0.0
            )
            direct_fraud_pct = (
                self.route_counts["direct_fraud"] / self.total_requests
                if self.total_requests > 0
                else 0.0
            )

            return {
                "total_requests": self.total_requests,
                "heavy_invocations": self.heavy_invocations,
                "heavy_percentage": heavy_percentage,
                "approve_percentage": approve_pct,
                "direct_fraud_percentage": direct_fraud_pct,
                "avg_latency": avg_latency,
                "compute_reduction_estimate": compute_reduction,
                "route_counts": dict(self.route_counts),
            }

