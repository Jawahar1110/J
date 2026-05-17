# Fix Bugs Across AgroSmart Project

## Goal Description

The user requests a full review of the project to identify and correct bugs in both the frontend (React/TSX) and backend (Node/Express). This includes syntax errors, type mismatches, runtime exceptions, missing imports, incorrect API usage, and any logical issues preventing the application from running correctly.

## User Review Required

> [!IMPORTANT]
> The plan involves installing dependencies and running the project locally. Please confirm that it is acceptable to modify files across the entire codebase. If you have any constraints (e.g., do not change certain files or avoid certain libraries), let me know.

## Open Questions

> [!WARNING]
> - Do you have any specific environment requirements (Node version, package manager) that we should respect?
> - Are there any parts of the application that are intentionally incomplete (e.g., placeholder API endpoints) that should not be altered?
> - Should we prioritize fixing the frontend UI first, the backend API, or address both in parallel?

## Proposed Changes

---
### Frontend (React/TSX)
- Run `npm install` in `frontend/` and run the TypeScript compiler (`npx tsc --noEmit`). Capture any type errors.
- Run linter (`npm run lint` if configured) to locate style and potential runtime bugs.
- Identify missing imports, mismatched component names, incorrect prop types, and usage of undefined variables (e.g., `useFarmData` context may be missing provider).
- Fix case‑sensitivity issues (e.g., comparing pump status with `'on'` vs `'ON'`).
- Ensure all referenced components (`CircularGauge`, `LinearGauge`, `HalfDialGauge`, `ActionCard`, etc.) are correctly exported and imported.
- Verify API calls (`api.post('/api/farms/...')`) point to a running backend endpoint and handle errors gracefully.
- Add missing `key` props in lists where applicable.
- Address any UI bugs identified during manual testing (e.g., layout overflow, broken icons).

---
### Backend (Node/Express)
- Run `npm install` in `backend/`.
- Execute the server (`node src/server.js` or `npm run dev`) and observe console for startup errors.
- Review route handlers for missing `await` on async DB calls, improper error handling, and inconsistent response formats.
- Ensure environment variables in `.env` are loaded (`dotenv`) and that required variables (MongoDB URI, JWT secret) are present.
- Fix any reference errors (e.g., misspelled model names, undefined variables).
- Add basic input validation where missing.
- Verify that authentication middleware (`auth.js`) correctly validates tokens and populates `req.user`.

---
### Shared
- Run integration tests (if any) or manually test core user flows: login, dashboard view, AI prediction, irrigation control, market page, alerts.
- Commit changes with clear commit messages.

## Verification Plan

### Automated Tests
- Run `npm run lint` and ensure zero lint errors.
- Run `npx tsc --noEmit` and ensure zero TypeScript errors.
- Start backend and frontend servers and confirm no uncaught exceptions.

### Manual Verification
- Open the app in a browser and verify each page renders without console errors.
- Test login flow, AI prediction button, pump control toggles, and market cart functionality.
- Confirm that alerts load and can be filtered.
- Check that data visualizations (charts, gauges) display correctly.

Once you approve this plan, I will proceed with the implementation.
