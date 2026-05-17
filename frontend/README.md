## Solar Irrigation Frontend (React + Vite)

### Prerequisites

- Node.js ≥ 18 / npm ≥ 9 recommended (Vite 5 + Rollup 4 warns on npm 7 engines but still succeeds).

### Setup

```bash
cd frontend
cp .env.example .env.development.local   # or export VITE_API_BASE in shell
npm install
npm run dev                               # launches Vite dev server on :5173
```

`VITE_API_BASE` must point at the REST host (`http://localhost:5000` by default). Socket.IO inherits the same origin.

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Vite hot reload development |
| `npm run build` | Type-check + production bundle (`dist/`). |
| `npm run preview` | Static preview of bundle |

### Implemented UX pillars

1. **Role-aware dashboards** – farmers pick among owned farms pulled from JWT session; admins can browse across seed data.
2. **Live telemetry ingestion** via `farm:subscribe` handshake + Redux-free local React state.
3. **Irrigation control** tabs – switches automatic vs manual actuator paths hitting `/irrigation/mode`.
4. **AI outlook** pane – invokes ML microservice proxies and visualizes probabilistic ladders with Recharts.
5. **Soil + water advisors** rendered from horticultural cues (lime/gypsum, NPK, salinity summaries).
6. **Community bulletin + markets** leveraging `/api/community` + `/api/market`.
7. **Internationalisation** toggle (English ⇄ Kannada via `react-i18next`; syncs PATCH `/users/me`).
8. **Dark mode**, Earth-tone palettes, Tailwind+MUI interplay.
9. **Exports**: CSV telemetry dumps (PapaParse) + textual PDF dossiers (jsPDF).
10. **PWA scaffolding** manifest + minimalist service worker caches shell assets offline.

### Production hosting tips

- Serve `dist/` from CDN/static host and reverse-proxy REST under same domain when possible for cookie-free JWT header usage.
- Reconfigure sockets for TLS (`wss://`) aligning with infra.
