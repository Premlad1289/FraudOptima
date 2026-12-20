from dataclasses import dataclass
from typing import List, Tuple

import joblib
import numpy as np
import pandas as pd

from src.data_loader import load_data
from src.preprocessing import clean_dataframe, encode_categorical, split_data
from src.models.heavy_model import load_heavy_model
from src.models.lightweight_model import CALIBRATED_PATH

from app.core.config import Settings
from app.core.feature_pipeline import FeaturePipeline


@dataclass
class AppContext:
    calibrated_model: object
    heavy_model: object
    heavy_scaler: object
    feature_pipeline: FeaturePipeline
    X_test: np.ndarray
    y_test: np.ndarray


def initialize_models_and_data(settings: Settings) -> AppContext:
    """
    Load pre-trained models and prepare test distribution
    for Monte Carlo simulations and feature alignment.
    """
    # Load calibrated lightweight model
    calibrated_model = joblib.load(CALIBRATED_PATH)

    # Prepare data to infer feature columns and simulation set
    df = load_data(settings.data_path)
    df = clean_dataframe(df)
    df = encode_categorical(df)

    X_train, X_test, y_train, y_test = split_data(
        df,
        test_size=settings.simulation_test_size,
    )

    feature_columns: List[str] = list(X_train.columns)
    feature_pipeline = FeaturePipeline(feature_columns=feature_columns)

    # Heavy model input dimensionality matches feature vector size
    input_dim = len(feature_columns)
    heavy_model, heavy_scaler = load_heavy_model(input_dim=input_dim)

    return AppContext(
        calibrated_model=calibrated_model,
        heavy_model=heavy_model,
        heavy_scaler=heavy_scaler,
        feature_pipeline=feature_pipeline,
        X_test=X_test.to_numpy(dtype=float),
        y_test=y_test.to_numpy(dtype=int),
    )

