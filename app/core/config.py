import os
from pydantic import BaseModel


class Settings(BaseModel):
    """
    Application configuration loaded from environment variables
    with sensible defaults for local development.
    """

    data_path: str = os.getenv(
        "DATA_PATH",
        "data/online_payments_fraud.csv",
    )
    model_dir: str = os.getenv("MODEL_DIR", "models")

    low_threshold: float = float(os.getenv("LOW_THRESHOLD", "0.005"))
    high_threshold: float = float(os.getenv("HIGH_THRESHOLD", "0.80"))

    c_light: float = float(os.getenv("C_LIGHT", "1.0"))
    c_heavy: float = float(os.getenv("C_HEAVY", "20.0"))

    simulation_test_size: float = float(os.getenv("SIMULATION_TEST_SIZE", "0.2"))

