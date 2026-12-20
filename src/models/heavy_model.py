import torch
import torch.nn as nn
import torch.optim as optim
import numpy as np
import os
import joblib

from sklearn.metrics import classification_report, roc_auc_score, precision_recall_curve
from sklearn.preprocessing import StandardScaler
from torch.utils.data import DataLoader, TensorDataset
from time import time


MODEL_PATH = "models/heavy_model.pt"
SCALER_PATH = "models/heavy_scaler.pkl"

os.makedirs("models", exist_ok=True)


# --------------------------------------------------
# Model Architecture
# --------------------------------------------------
class HeavyNet(nn.Module):
    def __init__(self, input_dim):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(input_dim, 128),
            nn.ReLU(),
            nn.BatchNorm1d(128),

            nn.Linear(128, 64),
            nn.ReLU(),
            nn.BatchNorm1d(64),

            nn.Linear(64, 32),
            nn.ReLU(),

            nn.Linear(32, 1)
        )

    def forward(self, x):
        return self.net(x)


# --------------------------------------------------
# Train Heavy Model
# --------------------------------------------------
def train_heavy_model(
    X_train,
    y_train,
    epochs=5,
    lr=0.001,
    batch_size=8192,
    force_retrain=False
):

    # If saved model exists → load
    if os.path.exists(MODEL_PATH) and os.path.exists(SCALER_PATH) and not force_retrain:
        print("Loading existing Heavy model...")
        model, scaler = load_heavy_model(X_train.shape[1])
        return model, scaler

    print("Training new Heavy model...")

    scaler = StandardScaler()
    X_train = scaler.fit_transform(X_train)

    X_tensor = torch.tensor(X_train, dtype=torch.float32)
    y_tensor = torch.tensor(y_train.values, dtype=torch.float32).view(-1, 1)

    dataset = TensorDataset(X_tensor, y_tensor)
    loader = DataLoader(dataset, batch_size=batch_size, shuffle=True)

    model = HeavyNet(X_train.shape[1])

    pos_weight = (len(y_train) - y_train.sum()) / y_train.sum()
    pos_weight_tensor = torch.tensor([pos_weight], dtype=torch.float32)

    criterion = nn.BCEWithLogitsLoss(pos_weight=pos_weight_tensor)
    optimizer = optim.Adam(model.parameters(), lr=lr)

    model.train()

    for epoch in range(epochs):
        total_loss = 0

        for xb, yb in loader:
            optimizer.zero_grad()
            outputs = model(xb)
            loss = criterion(outputs, yb)
            loss.backward()
            optimizer.step()
            total_loss += loss.item()

        print(f"Epoch {epoch+1}/{epochs}, Loss: {total_loss/len(loader):.6f}")

    # Save model + scaler
    torch.save(model.state_dict(), MODEL_PATH)
    joblib.dump(scaler, SCALER_PATH)

    print("Heavy model saved.")

    return model, scaler


# --------------------------------------------------
# Load Heavy Model
# --------------------------------------------------
def load_heavy_model(input_dim):

    model = HeavyNet(input_dim)
    model.load_state_dict(torch.load(MODEL_PATH))
    model.eval()

    scaler = joblib.load(SCALER_PATH)

    return model, scaler


# --------------------------------------------------
# Evaluate Heavy Model
# --------------------------------------------------
def evaluate_heavy_model(model, scaler, X_test, y_test, target_recall=0.99):

    X_test = scaler.transform(X_test)
    X_tensor = torch.tensor(X_test, dtype=torch.float32)

    model.eval()

    start = time()
    with torch.no_grad():
        logits = model(X_tensor)
        probs = torch.sigmoid(logits).numpy().flatten()
    end = time()

    auc = roc_auc_score(y_test, probs)

    # Choose threshold for target recall
    precisions, recalls, thresholds = precision_recall_curve(y_test, probs)

    chosen_threshold = 0.5  # fallback

    for r, t in zip(recalls[:-1], thresholds):
        if r >= target_recall:
            chosen_threshold = t
            break

    preds = (probs > chosen_threshold).astype(int)

    print("\nHeavy Model Results")
    print("Chosen Threshold:", chosen_threshold)
    print("AUC:", auc)
    print("Inference Time (seconds):", end - start)
    print(classification_report(y_test, preds))

    return probs, end - start, chosen_threshold