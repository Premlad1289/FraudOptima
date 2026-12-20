from typing import List, Sequence

import numpy as np
import pandas as pd

from app.models.schemas import Transaction


class FeaturePipeline:
    """
    Utility to transform raw transaction objects into
    model-ready feature vectors aligned with training columns.
    """

    def __init__(self, feature_columns: Sequence[str]) -> None:
        self.feature_columns: List[str] = list(feature_columns)
        self.type_columns: List[str] = [
            col for col in self.feature_columns if col.startswith("type_")
        ]

    def transform_single(self, tx: Transaction) -> np.ndarray:
        """
        Transform a single transaction into a 2D numpy array
        matching the model's feature order.
        """
        base = {
            "step": tx.step,
            "amount": tx.amount,
            "oldbalanceOrg": tx.oldbalanceOrg,
            "newbalanceOrig": tx.newbalanceOrig,
            "oldbalanceDest": tx.oldbalanceDest,
            "newbalanceDest": tx.newbalanceDest,
        }

        for col in self.type_columns:
            base[col] = 0

        type_col = f"type_{tx.type}"
        if type_col in self.type_columns:
            base[type_col] = 1

        df = pd.DataFrame([base])
        df = df.reindex(columns=self.feature_columns, fill_value=0)
        return df.to_numpy(dtype=float)

