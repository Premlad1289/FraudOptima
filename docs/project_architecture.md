# FraudOptima: Deep Internal Architecture & Working Mechanism

## 1. System Overview & Core Philosophy
FraudOptima is built on a **Multi-Tier Confidence-Gated Architecture**. The objective is to evaluate financial transactions for fraud while mathematically optimizing the trade-off between computational cost and model recall.

Baseline fraud systems often process every transaction using a computationally intensive deep learning model (e.g., $C_{heavy} = 20$ units of compute). FraudOptima introduces a two-tier confidence gate:
- **Tier 1**: A lightweight, calibrated gradient boosting model with minimal inference latency ($C_{light} = 1$ unit).
- **Tier 2**: A heavy PyTorch deep neural network, invoked *only* when Tier 1 exhibits uncertainty.

By leveraging probability calibration on Tier 1, the model outputs true probabilities $P(Fraud|X)$. The inference engine uses these probabilities against dynamic thresholds (`LOW` and `HIGH`) to route transactions, achieving significant compute reduction ($>80\%$) with negligible loss in recall.

---

## 2. Technology Stack & Core Algorithms

### A. Core Technologies
- **Backend Application**: **Python 3.11**, **FastAPI** (for high-concurrency asynchronous endpoints), and **Uvicorn** (ASGI server).
- **Machine Learning Libraries**: **PyTorch** (deep learning operations), **LightGBM** (tree-based learning), and **Scikit-Learn** (preprocessing and calibration).
- **Data Engineering**: **Pandas** and **NumPy** for fast, vectorized feature transformations.
- **Frontend & Visualization**: **React 18** with **TypeScript** and **Vite**, utilizing **Tailwind CSS** for styling, **Framer Motion** for animations, and **Recharts** for real-time analytics.

### B. Core Algorithms
- **Tier 1 Classification Algorithm**: **LightGBM (Light Gradient Boosting Machine)**. A highly efficient gradient-boosted decision tree algorithm chosen for its unmatched inference speed and performance on tabular financial data.
- **Probability Calibration Algorithm**: **Isotonic Regression**. Applied as a wrapper around LightGBM during training. It maps raw classifier outputs to strict, reliable probabilities, which is mathematically required for the threshold-based Confidence Gate to function safely.
- **Tier 2 Deep Learning Algorithm**: **Multi-Layer Perceptron (MLP)**. A PyTorch-based Feed-Forward Neural Network consisting of dense linear layers, ReLU activations, and Dropout regularization. It resolves ambiguous feature patterns that the tree-based model cannot confidently classify.
- **Cost Estimation Algorithm**: **Monte Carlo Simulation**. Used by the dashboard to randomly sample $N$ transactions from a test distribution, applying vectorized threshold logic to probabilistically forecast compute savings and recall before pushing threshold changes to production.
- **Data Scaling Algorithm**: **Z-Score Normalization (StandardScaler)**. Applied exclusively before Tier 2 inference to stabilize neural network gradients.

---

## 3. Request Lifecycle & Internal Workings

### Phase 1: Ingestion & Preprocessing
When a client sends a `POST /api/predict` request, the FastAPI application (`app/routes/prediction.py`) receives a JSON payload mapping to the `Transaction` Pydantic schema.
1. **Schema Validation**: FastAPI strictly validates types and structures (e.g., `amount`, `oldbalanceOrg`, `newbalanceDest`).
2. **Feature Pipeline Transformation**: The `AppContext` singleton passes the transaction to `feature_pipeline.py`, which executes deterministic feature engineering (e.g., calculating balance deltas) and maps categorical strings into a one-hot encoded NumPy vector $X_{raw}$.

### Phase 2: Tier 1 Probabilistic Inference
The vector $X_{raw}$ is immediately processed by the pre-loaded **Calibrated LightGBM model**.
$$ P_{light} = Model_{Calibrated}(X_{raw}) $$
Because the LightGBM classifier is wrapped in an `IsotonicRegression` calibrator, $P_{light}$ is a mathematically strict probability between 0.0 and 1.0.

### Phase 3: The Confidence Gating Algorithm
The `InferenceEngine` (`app/services/inference_engine.py`) reads the current state of the `Thresholds` singleton. It evaluates $P_{light}$ against $\theta_{LOW}$ and $\theta_{HIGH}$:

- **Condition A (Fast-Track Approve)**: If $P_{light} < \theta_{LOW}$
  - **Action**: Bypasses the heavy model entirely. Assigned route: `"approve"`.
- **Condition B (Fast-Track Fraud)**: If $P_{light} > \theta_{HIGH}$
  - **Action**: Bypasses the heavy model entirely. Assigned route: `"direct_fraud"`.
- **Condition C (Deep Inspection)**: If $\theta_{LOW} \le P_{light} \le \theta_{HIGH}$
  - **Action**: The LightGBM model is deemed "uncertain" (high entropy). The transaction must be passed to Tier 2. Assigned route: `"heavy"`.

### Phase 4: Tier 2 Deep Neural Network (Conditional)
If the transaction falls into Condition C (`"heavy"`):
1. $X_{raw}$ is normalized via a `StandardScaler` (`heavy_scaler.pkl`) into $X_{scaled}$ to ensure gradient stability.
2. $X_{scaled}$ is converted to a `torch.Tensor` (dtype `float32`) and passed through the PyTorch Multi-Layer Perceptron (MLP) loaded in `heavy_model.pt`.
3. The raw logits outputted by the final layer are passed through a Sigmoid activation function to generate the final heavy probability:
$$ P_{heavy} = \sigma(MLP(X_{scaled})) $$

### Phase 5: Metric Tracking & Explanations Generation
1. **Latency Calculation**: `perf_counter()` records the exact millisecond latency of the entire pipeline.
2. **State Synchronization**: The `StatsTracker` singleton (`app/services/stats_tracker.py`) is updated asynchronously to recalculate global moving averages, total requests, routing distributions, and the running compute reduction metrics.
3. **Explanation Injection**: Based on hardcoded heuristics and feature importance analysis (e.g., origin account drained to zero, amount > 50,000), specific explanation nodes are appended to the response context.

### Phase 6: Output Payload
The endpoint constructs and returns a `PredictionResponse` JSON payload to the client. This payload strictly contains:
- The decided `route` (`approve`, `direct_fraud`, `heavy`).
- The initial `light_prob`.
- The `heavy_prob` (which is `null` if the fast-track was taken).
- The pipeline execution `latency_ms`.
- The array of `explanations` for auditability.

---

## 4. The Monte Carlo Cost Simulation Engine
To validate the economic value of the system, FraudOptima utilizes the aforementioned **Monte Carlo Simulation** algorithm (`simulate_monte_carlo` in `app/services/inference_engine.py`). 

When the `/api/simulate` endpoint receives a request, the engine:
1. Samples a specified number $N$ of transactions from the held-out `X_test` data matrix.
2. Applies the currently active $\theta_{LOW}$ and $\theta_{HIGH}$ to run a vectorized routing simulation across all $N$ transactions.
3. Calculates the Expected Heavy Percentage:
   $$ Expected Heavy Percentage = \frac{\text{Count of Condition C transactions}}{N} $$
4. Computes the financial savings margin using the formula:
   $$ Savings = (N \times C_{heavy}) - \Big(N \times C_{light} + (Count_{heavy} \times C_{heavy})\Big) $$
5. Evaluates model `Recall` by identifying true positive fraud captures within the simulated routing.

The output JSON provides administrators with exact empirical projections of computational cost reduction and risk capture before deploying threshold changes to the live ingestion stream.
