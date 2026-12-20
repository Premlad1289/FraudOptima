from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import Settings
from app.routes.prediction import router as prediction_router
from app.services.model_loader import initialize_models_and_data
from app.services.stats_tracker import StatsTracker
from app.services.inference_engine import Thresholds


def create_app() -> FastAPI:
    app = FastAPI(
        title="FraudOptima API",
        version="1.0.0",
        description="Confidence-gated multi-tier fraud detection API",
    )

    # Enable CORS
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],  
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    settings = Settings()
    app.state.settings = settings
    app.state.stats_tracker = StatsTracker(settings=settings)
    app.state.thresholds = Thresholds(
        low=settings.low_threshold,
        high=settings.high_threshold,
    )

    # Load models and data at startup
    @app.on_event("startup")
    async def startup_event() -> None:
        context = initialize_models_and_data(settings)
        app.state.context = context

    # Mount all prediction-related endpoints under /api
    app.include_router(prediction_router, prefix="/api")

    return app


app = create_app()

