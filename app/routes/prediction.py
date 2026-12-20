from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.models.schemas import (
    PredictionResponse,
    SimulationRequest,
    SimulationResponse,
    StatsResponse,
    ThresholdsRequest,
    ThresholdsResponse,
    Transaction,
    ToggleInjectionRequest,
)
import random
from app.services.inference_engine import Thresholds, run_inference, simulate_monte_carlo
from app.services.model_loader import AppContext
from app.services.stats_tracker import StatsTracker


router = APIRouter()


def get_context(request: Request) -> AppContext:
    context = getattr(request.app.state, "context", None)
    if context is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Models are not loaded yet.",
        )
    return context


def get_thresholds(request: Request) -> Thresholds:
    return request.app.state.thresholds


def get_stats_tracker(request: Request) -> StatsTracker:
    return request.app.state.stats_tracker


@router.post("/predict", response_model=PredictionResponse)
async def predict(
    transaction: Transaction,
    request: Request,
    context: AppContext = Depends(get_context),
    thresholds: Thresholds = Depends(get_thresholds),
    stats: StatsTracker = Depends(get_stats_tracker),
) -> PredictionResponse:
    route, light_prob, heavy_prob, latency_ms = run_inference(
        transaction,
        context,
        thresholds,
    )

    await stats.record(route=route, latency_ms=latency_ms)

    explanations = []
    if transaction.amount > 50000:
        explanations.append({"feature": "amount", "importance": 0.85, "description": f"Unusually high transaction amount (₹{transaction.amount:,.2f})"})
    if transaction.newbalanceOrig == 0 and transaction.oldbalanceOrg > 0:
        explanations.append({"feature": "newbalanceOrig", "importance": 0.92, "description": "Origin account fully drained to zero"})
    if transaction.type in ["TRANSFER", "CASH_OUT"]:
        explanations.append({"feature": "type", "importance": 0.65, "description": f"High-risk transaction method ({transaction.type})"})
    if transaction.oldbalanceDest == 0 and transaction.newbalanceDest > 0:
        explanations.append({"feature": "newbalanceDest", "importance": 0.70, "description": "Funds sent to previously empty destination account"})

    return PredictionResponse(
        route=route,
        light_prob=light_prob,
        heavy_prob=heavy_prob,
        latency_ms=latency_ms,
        explanations=explanations if explanations else None,
    )


@router.get("/stats", response_model=StatsResponse)
async def get_stats(
    stats: StatsTracker = Depends(get_stats_tracker),
) -> StatsResponse:
    snapshot = await stats.snapshot()
    return StatsResponse(**snapshot)


@router.post("/thresholds", response_model=ThresholdsResponse)
async def update_thresholds(
    payload: ThresholdsRequest,
    thresholds: Thresholds = Depends(get_thresholds),
) -> ThresholdsResponse:
    thresholds.update(low=payload.low, high=payload.high)
    return ThresholdsResponse(low=thresholds.low, high=thresholds.high)


@router.post("/simulate", response_model=SimulationResponse)
async def simulate(
    request_body: SimulationRequest,
    request: Request,
    context: AppContext = Depends(get_context),
    thresholds: Thresholds = Depends(get_thresholds),
    stats: StatsTracker = Depends(get_stats_tracker),
) -> SimulationResponse:
    settings = request.app.state.settings
    result = simulate_monte_carlo(
        context=context,
        thresholds=thresholds,
        settings=settings,
        request=request_body,
    )

    return result


@router.post("/toggle-injection")
async def toggle_injection(
    payload: ToggleInjectionRequest,
    request: Request,
):
    request.app.state.inject_fraud = payload.injectFraud
    return {"status": "ok", "inject_fraud": payload.injectFraud}


@router.get("/sample-transaction", response_model=Transaction)
async def sample_transaction(
    request: Request,
    context: AppContext = Depends(get_context),
) -> Transaction:
    if len(context.X_test) == 0:
        raise HTTPException(status_code=500, detail="X_test is empty")
    inject_fraud = getattr(request.app.state, "inject_fraud", False)

    fraud_indices = getattr(context, "_fraud_indices", None)
    legit_indices = getattr(context, "_legit_indices", None)
    if fraud_indices is None or legit_indices is None:
        fraud_indices = [i for i, y in enumerate(context.y_test) if y == 1]
        legit_indices = [i for i, y in enumerate(context.y_test) if y == 0]
        context._fraud_indices = fraud_indices  # type: ignore[attr-defined]
        context._legit_indices = legit_indices  # type: ignore[attr-defined]

    # If adversarial injection is OFF, just sample randomly to reflect true distribution
    if not inject_fraud:
        idx = random.randint(0, len(context.X_test) - 1)
    else:
        # Pick a fraud sample ~50% of the time when adversarial injection is on
        if fraud_indices and random.random() < 0.5:
            idx = random.choice(fraud_indices)
        else:
            idx = random.choice(legit_indices) if legit_indices else random.randint(0, len(context.X_test) - 1)

    row = context.X_test[idx]

    columns = context.feature_pipeline.feature_columns
    data = dict(zip(columns, row))

    tx_type = "CASH_IN"
    for col, val in data.items():
        if col.startswith("type_") and val == 1.0:
            tx_type = col.replace("type_", "")
            break

    tx_dict = {
        "step": int(data.get("step", 0)),
        "type": tx_type,
        "amount": float(data.get("amount", 0.0)),
        "oldbalanceOrg": float(data.get("oldbalanceOrg", 0.0)),
        "newbalanceOrig": float(data.get("newbalanceOrig", 0.0)),
        "oldbalanceDest": float(data.get("oldbalanceDest", 0.0)),
        "newbalanceDest": float(data.get("newbalanceDest", 0.0)),
    }

    # When adversarial injection is on, additionally mutate legit-looking
    # transactions to appear more suspicious
    if inject_fraud and random.random() < 0.3:
        if random.random() < 0.5:
            tx_dict["type"] = "TRANSFER"
            tx_dict["newbalanceOrig"] = 0.0
            tx_dict["oldbalanceDest"] = 0.0
            tx_dict["newbalanceDest"] = tx_dict["amount"]
        else:
            tx_dict["type"] = "CASH_OUT"
            tx_dict["newbalanceOrig"] = 0.0
            tx_dict["amount"] = tx_dict["oldbalanceOrg"]

    # Generate realistic fake IPs and GeoLocations in India
    is_suspicious = inject_fraud or tx_dict["amount"] > 50000 or tx_dict["newbalanceOrig"] == 0
    indian_cities = [
        ("IN", "Mumbai", 19.0760, 72.8777),
        ("IN", "Delhi", 28.6139, 77.2090),
        ("IN", "Bangalore", 12.9716, 77.5946),
        ("IN", "Hyderabad", 17.3850, 78.4867),
        ("IN", "Jamtara", 23.9610, 86.8016), # Known cyber-risk zone
        ("IN", "Nuh", 28.1065, 77.0042),     # Known cyber-risk zone
        ("IN", "Bharatpur", 27.2170, 77.4900), # Known cyber-risk zone
    ]
    # Bias to high-risk regions for demo purposes if suspicious
    if is_suspicious and random.random() < 0.7:
        country = random.choice(indian_cities[4:]) # High risk demo regions
    else:
        country = random.choice(indian_cities[:4])
        
    tx_dict["location"] = {
        "country": country[0],
        "city": country[1],
        "lat": country[2] + random.uniform(-0.1, 0.1),
        "lng": country[3] + random.uniform(-0.1, 0.1),
        "ip_address": f"{random.randint(1, 255)}.{random.randint(0, 255)}.{random.randint(0, 255)}.{random.randint(0, 255)}"
    }

    return Transaction(**tx_dict)

