## AI-Based Smart Solar Irrigation Platform

This repository implements the intelligent full-stack scaffold described for the “AI-Based Smart Solar Irrigation System with Predictive Analytics and Community Water Management” capstone specification. Each tier is runnable locally and communicates through documented REST endpoints, Socket.IO telemetry, and an optional Flask microservice for predictive irrigation outlooks.

### High-level topology

```
React + Tailwind + MUI dashboard  ⇄  Express/Mongo/JWT API ⇄ Flask ML service
                                         ⇅
                                   Socket.IO live IoT emulation
```

### Components

| Path | Responsibility |
| --- | --- |
| `frontend/` | React (Vite) operator cockpit with Kannada i18n, dark mode, PWA shell, CSV/PDF exports, Recharts dashboards, Socket.IO ingestion. |
| `backend/` | Express API, JWT auth/RBAC stubs, irrigation rule-engine, CropProfile catalogue, alerting, simulated telemetry pump, Weather API hookup, Socket.IO broadcaster. |
| `ml-service/` | Flask inference API + reproducible sklearn training pipeline feeding RandomForest classifier/regressor hybrids. |

### Quick start checklist

1. **MongoDB**: start a local replica set/cluster or Atlas URI.
2. **Backend**: duplicate `backend/.env.example` → `.env`, run `npm install && npm run seed && npm run dev`.
3. **Machine learning**: Python 3.10+ strongly recommended (`python -m pip install --upgrade pip`, then `pip install -r ml-service/requirements.txt`, `python train_model.py`).
4. **Inference API**: `python ml-service/app.py` (hosts `/predict`).
5. **Frontend**: duplicate `frontend/.env.example`, `npm install && npm dev`.

Detailed notes live in each sub-README (`backend/README.md`, `frontend/README.md`, `ml-service/README.md`). Default seeded credentials print when `npm run seed` completes.

### Optional extras from the refined prompt

- **Blockchain-backed water ledger / heavy gamification** – not scaffolded yet; sockets + Mongo logs provide the seam to snapshot hashes if desired.
- **OpenWeather ingestion** – set `WEATHER_API_KEY`, `WEATHER_CITY`; otherwise deterministic mock forecasting keeps the dashboards alive offline.
- **Progressive Web App** – `/public/manifest.webmanifest` plus `service-worker/sw.js` cache shell assets; telemetry still needs the API online.

Refer to submodule README files for prerequisites, troubleshooting, evaluation metrics, and model interpretation.
