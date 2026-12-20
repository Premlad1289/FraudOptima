import lightgbm as lgb
from sklearn.metrics import classification_report, roc_auc_score, brier_score_loss
from sklearn.calibration import CalibratedClassifierCV
import joblib
import os


MODEL_PATH = "models/lightgbm.pkl"
CALIBRATED_PATH = "models/calibrated.pkl"

os.makedirs("models", exist_ok=True)


# --------------------------------------------------
# Train Lightweight Model
# --------------------------------------------------
def train_lightweight_model(X_train, y_train, force_retrain=False):

    # If model exists and not forcing retrain → load
    if os.path.exists(MODEL_PATH) and not force_retrain:
        print("Loading existing LightGBM model...")
        return joblib.load(MODEL_PATH)

    print("Training new LightGBM model...")

    model = lgb.LGBMClassifier(
        objective="binary",
        class_weight="balanced",
        n_estimators=200,
        learning_rate=0.05,
        num_leaves=31,
        random_state=42
    )

    model.fit(X_train, y_train)

    joblib.dump(model, MODEL_PATH)
    print("LightGBM model saved.")

    return model


# --------------------------------------------------
# Calibrate Model
# --------------------------------------------------
def calibrate_model(model, X_train, y_train, force_retrain=False):

    if os.path.exists(CALIBRATED_PATH) and not force_retrain:
        print("Loading existing calibrated model...")
        return joblib.load(CALIBRATED_PATH)

    print("Calibrating model...")

    calibrated = CalibratedClassifierCV(
        model,
        method="isotonic",
        cv=3
    )

    calibrated.fit(X_train, y_train)

    joblib.dump(calibrated, CALIBRATED_PATH)
    print("Calibrated model saved.")

    return calibrated


# --------------------------------------------------
# Evaluate Raw Model
# --------------------------------------------------
def evaluate_model(model, X_test, y_test):

    y_pred = model.predict(X_test)
    y_probs = model.predict_proba(X_test)[:, 1]

    print("\nClassification Report:")
    print(classification_report(y_test, y_pred))

    print("\nAUC-ROC:", roc_auc_score(y_test, y_probs))

    return y_probs


# --------------------------------------------------
# Evaluate Calibrated Model
# --------------------------------------------------
def evaluate_calibrated(model, X_test, y_test):

    probs = model.predict_proba(X_test)[:, 1]

    print("\nCalibrated Brier Score:",
          brier_score_loss(y_test, probs))

    return probs