from typing import Dict, Literal, Optional

from pydantic import BaseModel, Field, conint, confloat


class FeatureExplanation(BaseModel):
    feature: str
    importance: float
    description: str

class Location(BaseModel):
    country: str
    city: str
    lat: float
    lng: float
    ip_address: str

class Transaction(BaseModel):
    """
    Incoming transaction payload for online inference.
    """

    step: conint(ge=0) = Field(..., description="Time step of the transaction")
    type: str = Field(..., description="Transaction type (e.g. CASH_OUT, TRANSFER)")
    amount: confloat(ge=0) = Field(..., description="Transaction amount")
    oldbalanceOrg: confloat(ge=0) = Field(..., description="Original balance of origin account")
    newbalanceOrig: confloat(ge=0) = Field(..., description="New balance of origin account")
    oldbalanceDest: confloat(ge=0) = Field(..., description="Original balance of destination account")
    newbalanceDest: confloat(ge=0) = Field(..., description="New balance of destination account")
    location: Optional[Location] = None

class PredictionResponse(BaseModel):
    route: Literal["approve", "direct_fraud", "heavy"]
    light_prob: float
    heavy_prob: Optional[float]
    latency_ms: float
    explanations: Optional[list[FeatureExplanation]] = None


class StatsResponse(BaseModel):
    total_requests: int
    heavy_invocations: int
    heavy_percentage: float
    approve_percentage: float = 0.0
    direct_fraud_percentage: float = 0.0
    avg_latency: float
    compute_reduction_estimate: float
    route_counts: Dict[str, int] = {}


class ThresholdsRequest(BaseModel):
    low: confloat(ge=0.0, le=1.0)
    high: confloat(ge=0.0, le=1.0)


class ThresholdsResponse(BaseModel):
    low: float
    high: float


class SimulationRequest(BaseModel):
    number_of_transactions: conint(ge=1, le=1_000_000) = 10_000


class SimulationResponse(BaseModel):
    expected_heavy_percentage: float
    estimated_recall: float
    cost_savings_per_million: float


class ToggleInjectionRequest(BaseModel):
    injectFraud: bool

