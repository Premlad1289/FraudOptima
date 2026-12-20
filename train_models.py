from src.data_loader import load_data, basic_info
from src.preprocessing import clean_dataframe, encode_categorical, split_data
from src.models.lightweight_model import (
    train_lightweight_model,
    evaluate_model,
    calibrate_model,
    evaluate_calibrated
)
from src.models.heavy_model import train_heavy_model

from sklearn.metrics import brier_score_loss, classification_report
import numpy as np
import pandas as pd
import torch


# --------------------------------------------------
# Threshold Sweep Utility
# --------------------------------------------------
def threshold_sweep(probs, y_test):
    results = []

    low_values = [0.001, 0.005, 0.01, 0.02]
    high_values = [0.8, 0.85, 0.9, 0.95]

    total = len(probs)
    total_fraud = np.sum(y_test == 1)

    for LOW in low_values:
        for HIGH in high_values:
            if LOW >= HIGH:
                continue

            heavy = np.sum((probs >= LOW) & (probs <= HIGH))
            heavy_pct = heavy / total

            fraud_mask = (y_test == 1)
            fraud_approved = np.sum((probs < LOW) & fraud_mask)

            recall = (total_fraud - fraud_approved) / total_fraud

            results.append({
                "LOW": LOW,
                "HIGH": HIGH,
                "Recall": recall,
                "Heavy_%": heavy_pct,
                "Fraud_Approved": fraud_approved
            })

    return pd.DataFrame(results)


# --------------------------------------------------
# 1. Load Data
# --------------------------------------------------
df = load_data("data/online_payments_fraud.csv")
basic_info(df)


# --------------------------------------------------
# 2. Clean + Preprocess
# --------------------------------------------------
df = clean_dataframe(df)
df = encode_categorical(df)

X_train, X_test, y_train, y_test = split_data(df)

print("\nAfter cleaning:")
print("Train shape:", X_train.shape)
print("Test shape:", X_test.shape)


# --------------------------------------------------
# 3. Train Lightweight Model
# --------------------------------------------------
print("\nTraining Lightweight Model...")
model = train_lightweight_model(X_train, y_train)


# --------------------------------------------------
# 4. Evaluate Raw Model
# --------------------------------------------------
print("\nEvaluating Raw Lightweight Model...")
raw_probs = evaluate_model(model, X_test, y_test)

print("\nRaw Brier Score:",
      brier_score_loss(y_test, raw_probs))


# --------------------------------------------------
# 5. Calibrate Model
# --------------------------------------------------
print("\nCalibrating Model...")
calibrated_model = calibrate_model(model, X_train, y_train)

print("\nEvaluating Calibrated Model...")
calibrated_probs = evaluate_calibrated(
    calibrated_model,
    X_test,
    y_test
)


# --------------------------------------------------
# 6. Threshold Sweep
# --------------------------------------------------
print("\nRunning Threshold Sweep...")
sweep_results = threshold_sweep(calibrated_probs, y_test)

filtered = sweep_results[sweep_results["Recall"] >= 0.99]
filtered = filtered.sort_values("Heavy_%")

print("\nTop Configurations:")
print(filtered.head(10))


# --------------------------------------------------
# 7. Lock Optimized Threshold
# --------------------------------------------------
LOW = 0.005
HIGH = 0.80

print("\nUsing Optimized Thresholds:")
print("LOW =", LOW)
print("HIGH =", HIGH)


# --------------------------------------------------
# 8. Prepare Heavy Model Training Data (Ambiguous Only)
# --------------------------------------------------
print("\nPreparing Heavy Model Training Data...")

train_probs = calibrated_model.predict_proba(X_train)[:, 1]

ambiguous_train_mask = (
    (train_probs >= LOW) &
    (train_probs <= HIGH)
)

X_train_heavy = X_train[ambiguous_train_mask]
y_train_heavy = y_train[ambiguous_train_mask]

print("Ambiguous training samples:", len(X_train_heavy))
print("Fraud ratio in ambiguous region:",
      y_train_heavy.mean())


# --------------------------------------------------
# 9. Train Heavy Model (Specialist)
# --------------------------------------------------
print("\nTraining Heavy Model (Specialist)...")

heavy_model, scaler = train_heavy_model(
    X_train_heavy,
    y_train_heavy,
    epochs=5
)


# --------------------------------------------------
# 🔟 Multi-Tier Simulation
# --------------------------------------------------
print("\nRunning Full Multi-Tier Simulation...")

cal_probs = calibrated_probs
total = len(cal_probs)

approve_mask = cal_probs < LOW
direct_fraud_mask = cal_probs > HIGH
ambiguous_mask = (
    (cal_probs >= LOW) &
    (cal_probs <= HIGH)
)

# Heavy only on ambiguous
X_test_amb = X_test[ambiguous_mask]
X_test_amb_scaled = scaler.transform(X_test_amb)
X_tensor = torch.tensor(X_test_amb_scaled, dtype=torch.float32)

heavy_model.eval()
with torch.no_grad():
    logits = heavy_model(X_tensor)
    heavy_probs = torch.sigmoid(logits).numpy().flatten()

heavy_preds = (heavy_probs > 0.5)

# Final predictions
final_preds = np.zeros(total)

final_preds[approve_mask] = 0
final_preds[direct_fraud_mask] = 1
final_preds[ambiguous_mask] = heavy_preds.astype(int)

print("\nMulti-Tier Results:")
print(classification_report(y_test, final_preds))

print("Heavy Invocation %:",
      ambiguous_mask.sum() / total)


# --------------------------------------------------
# 11. Heavy-Only Baseline
# --------------------------------------------------
print("\nHeavy-Only Baseline...")

X_test_scaled = scaler.transform(X_test)
X_tensor_full = torch.tensor(X_test_scaled, dtype=torch.float32)

heavy_model.eval()
with torch.no_grad():
    logits_full = heavy_model(X_tensor_full)
    heavy_probs_full = torch.sigmoid(logits_full).numpy().flatten()

heavy_preds_full = (heavy_probs_full > 0.5)

print(classification_report(y_test, heavy_preds_full))


# --------------------------------------------------
# 12. Lightweight-Only Baseline
# --------------------------------------------------
print("\nLightweight-Only Baseline...")

lw_preds = (cal_probs > 0.5)

print(classification_report(y_test, lw_preds))
