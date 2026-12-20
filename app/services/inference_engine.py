from __future__ import annotations

from dataclasses import dataclass
from time import perf_counter
from typing import Tuple

import numpy as np
import torch
from fastapi import HTTPException, status

from app.core.config import Settings
from app.models.schemas import (
    PredictionResponse,
    SimulationRequest,
    SimulationResponse,
    Transaction,
)
from app.services.model_loader import AppContext


@dataclass
class Thresholds:
    low: float
    high: float

    def update(self, low: float, high: float) -> None:
        if low >= high:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="LOW threshold must be strictly less than HIGH.",
            )
        if not (0.0 <= low <= 1.0 and 0.0 <= high <= 1.0):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Thresholds must be between 0 and 1.",
            )
        self.low = low
        self.high = high


def run_inference(
    tx: Transaction,
    context: AppContext,
    thresholds: Thresholds,
) -> Tuple[str, float, float | None, float]:
    """
    Core multi-tier routing logic for a single transaction.
    Returns (route, light_prob, heavy_prob, latency_ms).
    """
    start = perf_counter()

    features = context.feature_pipeline.transform_single(tx)

    # Lightweight calibrated probability
    light_prob: float = float(
        context.calibrated_model.predict_proba(features)[:, 1][0]
    )

    route: str
    heavy_prob: float | None = None

    if light_prob < thresholds.low:
        route = "approve"
    elif light_prob > thresholds.high:
        route = "direct_fraud"
    else:
        route = "heavy"
        scaled = context.heavy_scaler.transform(features)
        x_tensor = torch.tensor(scaled, dtype=torch.float32)
        context.heavy_model.eval()
        with torch.no_grad():
            logits = context.heavy_model(x_tensor)
            heavy_prob = float(torch.sigmoid(logits).numpy().flatten()[0])

    latency_ms = (perf_counter() - start) * 1000.0
    return route, light_prob, heavy_prob, latency_ms


def simulate_monte_carlo(
    context: AppContext,
    thresholds: Thresholds,
    settings: Settings,
    request: SimulationRequest,
) -> SimulationResponse:
    """
    Monte Carlo simulation over the held-out test distribution
    using the existing calibrated + heavy models.
    """
    n_samples = int(request.number_of_transactions)

    X_test = context.X_test
    y_test = context.y_test
    total_available = X_test.shape[0]

    indices = np.random.randint(0, total_available, size=n_samples)
    X_subset = X_test[indices]
    y_subset = y_test[indices]

    # Lightweight probabilities
    light_probs = context.calibrated_model.predict_proba(X_subset)[:, 1]

    approve_mask = light_probs < thresholds.low
    direct_fraud_mask = light_probs > thresholds.high
    heavy_mask = ~(approve_mask | direct_fraud_mask)

    # Heavy model only on ambiguous region
    X_heavy = X_subset[heavy_mask]
    heavy_probs = np.zeros_like(light_probs)

    if X_heavy.size > 0:
        X_heavy_scaled = context.heavy_scaler.transform(X_heavy)
        x_tensor = torch.tensor(X_heavy_scaled, dtype=torch.float32)
        context.heavy_model.eval()
        with torch.no_grad():
            logits = context.heavy_model(x_tensor)
            heavy_probs_heavy = torch.sigmoid(logits).numpy().flatten()
        heavy_probs[heavy_mask] = heavy_probs_heavy

    # Final fraud prediction: use gating decision + heavy probabilities
    final_preds = np.zeros_like(y_subset, dtype=int)
    final_preds[approve_mask] = 0
    final_preds[direct_fraud_mask] = 1
    final_preds[heavy_mask] = (heavy_probs[heavy_mask] > 0.5).astype(int)

    total_frauds = int((y_subset == 1).sum())
    if total_frauds == 0:
        recall = 1.0
    else:
        true_positives = int(((final_preds == 1) & (y_subset == 1)).sum())
        recall = true_positives / total_frauds

    heavy_percentage = float(heavy_mask.mean())

    c_light = settings.c_light
    c_heavy = settings.c_heavy

    if c_heavy <= 0:
        cost_savings = 0.0
    else:
        multi_tier_cost_per_tx = c_light + heavy_percentage * c_heavy
        baseline_cost_per_tx = c_heavy
        savings_per_tx = baseline_cost_per_tx - multi_tier_cost_per_tx
        cost_savings = savings_per_tx * 1_000_000.0

    return SimulationResponse(
        expected_heavy_percentage=heavy_percentage,
        estimated_recall=recall,
        cost_savings_per_million=cost_savings,
    )

