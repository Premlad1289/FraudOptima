import pandas as pd
from sklearn.model_selection import train_test_split


def clean_dataframe(df: pd.DataFrame) -> pd.DataFrame:
    """
    Drop irrelevant and leakage columns.
    """
    df = df.drop(columns=["nameOrig", "nameDest", "isFlaggedFraud"])
    return df


def encode_categorical(df: pd.DataFrame) -> pd.DataFrame:
    """
    One-hot encode transaction type.
    """
    df = pd.get_dummies(df, columns=["type"], drop_first=True)
    return df


def split_data(df: pd.DataFrame, test_size: float = 0.2):
    """
    Stratified train-test split.
    """
    X = df.drop("isFraud", axis=1)
    y = df["isFraud"]

    return train_test_split(
        X,
        y,
        test_size=test_size,
        stratify=y,
        random_state=42
    )
