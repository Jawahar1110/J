## Solar Irrigation Backend (Express + MongoDB + Socket.IO)

### Prerequisites

- Node.js ≥ 18 / npm ≥ 9 (recommended; npm 7 works but emits engine warnings during Vite installs).
- MongoDB reachable at your `MONGODB_URI`.

### Installation

```bash
cd backend
cp .env.example .env           # customise secrets + URLs
npm install
npm run seed                   # seeds crop catalogue + demo identities
npm run dev                    # hot reload via nodemon
```

### Environment variables

| Key | Meaning |
| --- | --- |
| `PORT` | HTTP port (`5000` default). |
| `MONGODB_URI` | Mongo connection string |
| `JWT_SECRET` | Long opaque string powering farmer/admin tokens |
| `ML_SERVICE_URL` | Base URL pointing to Flask service (`http://127.0.0.1:5050`). |
| `WEATHER_API_KEY` / `WEATHER_CITY` | Optional OpenWeather forecast inputs. Leave empty for resilient mock telemetry. |
| `FRONTEND_ORIGIN` | CORS whitelist (comma separated if multiple). |

Default seeded admin/farmer accounts print to stdout when `seed` executes (override via `SEED_ADMIN_EMAIL`, `SEED_FARMER_EMAIL`, passwords env).

### Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | `nodemon src/server.js` |
| `npm start` | production entry |
| `npm run seed` | upserts CropProfile catalogue, inserts realistic synthetic neighbour farms |

### Architectural notes

1. **Rule engine**: `services/ruleEngine.js` applies rain skips, moisture comparisons with crop thresholds, configurable TDS cutoffs and heat-wave runtime boosters driven by thresholds stored inside each Farm document (`thresholds`).
2. **Pump intelligence**: simulated thermal & vibration ladders inside `services/iotSimulator.js` emit maintenance guidance for predictive upkeep narratives.
3. **Realtime pipeline**: Interval sampler mutates persisted Farm simulations, persists automation decisions, emits `farm:telemetry` Socket.IO payloads to room `farm:<id>` and alert fan-out to joined users.
4. **RBAC hooks**: Middleware `middleware/auth.js` issues JWT with `farmer/admin` scopes. Admin endpoints currently piggy-back on Farmers listing all farms (`GET /api/farms`).

### REST surface (non-exhaustive)

- `POST /api/auth/register` – creates Farmer + Demo farm.
- `POST /api/auth/login`
- `GET /api/auth/me`
- Farm CRUD + irrigation commands under `/api/farms/*`
- `GET /api/farms/community-summary` – anonymized aggregate analytics requested for communal dashboards.
- `GET /api/alerts`, `/api/community/posts`, `/api/market/mock-prices`.

### Telemetry payload contract

Example Socket.IO emission:

```json
{
  "farmId": "...",
  "simulation": { "...moisture, pH, TDS..." },
  "irrigation": { "...status skipReason runtime..." },
  "pump": { "...riskScore maintenanceSuggestion..." },
  "lastWeather": { "...probability temp source..." },
  "rules": { "...engine hint..." },
  "updatedAt": "ISO date"
}
```

### Troubleshooting

- **JWT errors**: regenerate secret in `.env` and relog frontend.
- **ML proxy 502**: run Flask inference + regenerate `artifact_bundle.joblib`.
- **No farms in UI**: rerun `seed` while Mongo reachable.
