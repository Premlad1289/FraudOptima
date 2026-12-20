# 🛡️ FraudOptima

**Confidence-Gated Multi-Tier Fraud Detection System**

FraudOptima is a high-performance, production-ready system that mathematically optimizes the trade-off between computational inference cost and fraud recall. It pipelines a lightweight, calibrated Gradient Boosting model (LightGBM) with a heavy, highly accurate Deep Neural Network (PyTorch) using dynamic confidence-gating thresholds.

Equipped with an asynchronous **FastAPI** backend and a highly reactive **React + Vite** control-center dashboard, FraudOptima enables real-time transaction processing, dynamic routing, and stochastic cost-savings simulations.

---

## ✨ Key Technical Features

- **Multi-Tier Confidence Gating**: Dynamically routes transactions based on Isotonically Calibrated probabilities from the Tier-1 LightGBM model:
  - `🟢 Approve` (Low probability, fast-track bypasses deep learning)
  - `🔴 Direct Fraud` (High probability, fast-track bypasses deep learning)
  - `🟡 Heavy Specialist` (Ambiguous cases forwarded to the Tier-2 PyTorch MLP)
- **Isotonic Probability Calibration**: Ensures the Tier-1 tree-based model outputs mathematically strict conditional probabilities, guaranteeing safe threshold-based gating.
- **Monte Carlo Simulation Engine**: Runs stochastic vectorized sampling on held-out test data to probabilistically forecast compute reduction and recall before deploying threshold changes.
- **Real-Time Analytics Dashboard**: Tracks sub-millisecond pipeline latency, dynamic routing distributions, and rolling compute reduction via thread-safe async singletons (`StatsTracker`).

---

## 🛠️ Technology Stack & Core Algorithms

**Backend Architecture**
- **Framework**: Python 3.11, FastAPI (Asynchronous ASGI), Uvicorn
- **Machine Learning**: PyTorch (Multi-Layer Perceptron), LightGBM (Gradient Boosted Trees), Scikit-Learn
- **Data Engineering**: Pandas, NumPy (Vectorized tensor transformations, Z-score scaling)
- **Dependency Management**: `uv` for lightning-fast environment resolution

**Frontend Architecture**
- **Framework**: React 18, TypeScript, Vite
- **Styling & UI**: Tailwind CSS, Framer Motion (Micro-animations)
- **Data Visualization**: Recharts (Dynamic metric tracking)
- **State Management**: Zustand, Axios (API polling)
- **Dependency Management**: `pnpm`

---

## 📁 Repository Structure

```text
FraudOptima/
├── app/                  # FastAPI asynchronous backend application
│   ├── core/             # Configuration and deterministic feature pipelines
│   ├── models/           # Pydantic schemas for strict API validation
│   ├── routes/           # REST endpoints (/predict, /stats, /simulate)
│   └── services/         # Inference engine, model singletons, lock-safe stats tracker
├── docs/                 # Detailed architectural documentation and contribution logs
├── src/                  # Core ML implementations (PyTorch nets, simulations)
├── web/                  # React + TypeScript Vite dashboard
├── models/               # Serialized model binaries (*.pkl, *.pt)
├── notebooks/            # Jupyter notebooks for data exploration
├── train_models.py       # Offline training pipeline (LightGBM + Calibration + MLP)
├── main.py               # FastAPI ASGI entrypoint
└── README.md             # Project documentation
```

---

## 🚀 Setup & Execution

### 1. Backend Setup

The backend utilizes `uv` for ultra-fast dependency management. Ensure you have Python installed.

```bash
# 1. Install dependencies using uv
uv sync

# 2. Configure the environment variables (Optional but recommended)
cp .env.example .env

# 3. Extract the Kaggle dataset
unzip data/PS_20174392719_1491204439457_log.csv.zip -d data/
ln -sf PS_20174392719_1491204439457_log.csv data/online_payments_fraud.csv

# 4. Train the models to generate serialized binaries in the models/ directory
uv run python3 train_models.py

# 5. Start the FastAPI server
uv run uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

- API Server: `http://localhost:8000`
- Swagger Interactive Documentation: `http://localhost:8000/docs`

### 2. Frontend Setup

The frontend control center is built with **Vite** and located in the `web` directory.

```bash
# 1. Navigate to the frontend directory
cd web

# 2. Install dependencies using pnpm
pnpm install

# 3. Start the development server
pnpm run dev
```

- Dashboard Interface: `http://localhost:5173`
- *Note: Vite is configured to implicitly proxy API calls (`/api/*`) to the FastAPI backend running on port 8000.*

---

## 🔌 Core API Endpoints

- `POST /api/predict`: Ingests a `Transaction` payload. Executes feature engineering, evaluates Tier-1 calibrated probability, and conditionally triggers the PyTorch model. Returns the decided route, latency, and inferred probabilities.
- `GET /api/stats`: Thread-safe retrieval of global system counters, rolling latencies, and real-time compute reduction metrics.
- `POST /api/thresholds`: Dynamically mutates the $\theta_{LOW}$ and $\theta_{HIGH}$ boundary states in memory.
- `POST /api/simulate`: Triggers the Monte Carlo engine over $N$ held-out samples to return expected mathematical cost savings and recall rates.

---

## 💰 Mathematical Cost Engine

FraudOptima compares the multi-tier pipeline's operational cost against a baseline "heavy-only" deep learning architecture:

- **$C_{light}$ = 1 unit** (Cost of LightGBM model invocation)
- **$C_{heavy}$ = 20 units** (Cost of PyTorch MLP invocation)

Every transaction incurs the $C_{light}$ cost. Only the subset of transactions deemed "ambiguous" (falling between the thresholds) incur the additional $C_{heavy}$ cost.

- **Baseline Architecture Cost**: $C_{baseline} = C_{heavy}$
- **Multi-Tier Architecture Cost**: $C_{multi} = C_{light} + (P_{heavy\_route} \times C_{heavy})$
- **Compute Reduction Margin**: $1.0 - \left( \frac{C_{multi}}{C_{baseline}} \right)$

By tuning the Confidence Gates on the dashboard, administrators can minimize $P_{heavy\_route}$, often achieving **>80% compute reduction** while maintaining near-perfect fraud recall.

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](file:///home/dhruv/Desktop/FraudOptima/LICENSE) file for details.

