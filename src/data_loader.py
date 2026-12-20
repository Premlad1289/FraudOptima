import pandas as pd


def load_data(path: str) -> pd.DataFrame:
    """
    Load dataset from CSV file.
    """
    df = pd.read_csv(path)
    return df


def basic_info(df: pd.DataFrame):
    """
    Print basic dataset diagnostics.
    """
    print("Shape:", df.shape)
    print("\nColumns:", df.columns.tolist())
    print("\nMissing values:\n", df.isnull().sum())
    print("\nClass distribution:\n", df["isFraud"].value_counts())
    print("\nFraud percentage:\n", df["isFraud"].value_counts(normalize=True))
