# Multiplayer Unicode Grid

Collaborative web app where every visitor can drop a single Unicode character on a shared 10 × 10 board. Updates propagate instantly to all connected clients via Server‑Sent Events (SSE).

## Tech Stack
- **Backend:** Node.js (built-in `http` server + SSE)
- **Frontend:** React + Vite + Tailwind CSS

## Prerequisites
- Node.js 18+ and npm installed locally

## Getting Started

Clone the repo (if you haven’t already) and then install dependencies for both services:

```bash
cd backend
npm install

cd ../frontend
npm install
```

### Run the Backend
```bash
cd backend
npm run dev    # or npm start for production mode
```
- Starts on `http://localhost:4000`
- Provides REST endpoints (`/state`, `/history`) and an SSE stream (`/events`)
- Holds the in-memory grid, history log, player cooldowns, and manages live-client connections

### Run the Frontend
```bash
cd frontend
npm run dev
```
- Boots Vite’s dev server (default `http://localhost:5173`)
- Proxies API requests to the backend URL defined in `App.tsx` (`http://localhost:4000`)

Visit the frontend URL in multiple browser tabs to see the multiplayer behaviour.

## How It Works
- **Player identity:** Each browser tab gets a UUID that’s stored in `localStorage`, ensuring consistent cooldown tracking per player.
- **Live sync:** The frontend opens an SSE connection to `/events`. The backend pushes:
  - `init` with the full grid/history snapshot and config
  - `grid_update` whenever any player fills a cell
  - `player_state` updates for cooldown timers
  - `online_count` to show how many players are connected
- **Submitting moves:** Clicking an empty cell opens a modal to enter a single Unicode character. The frontend POSTs to `/update`; the backend validates the request, updates the grid, logs history, enforces cooldowns, and broadcasts the change.
- **History scrubbing:** The React app keeps the full change list and lets users scrub back in time; while viewing history, live updates pause and submissions are disabled until you jump back to the latest state.

## Useful Scripts
- Backend: `npm start` (production), `npm run dev` (with automatic restart using nodemon)
- Frontend: `npm run dev`, `npm run build`, `npm run preview`

## Troubleshooting
- **Frontend can’t connect:** Ensure the backend is running on port 4000; adjust `API_BASE_URL` in `frontend/src/App.tsx` if you change the port.
- **Stale cooldown status:** The backend stores state in memory; restart the backend if you need a clean slate.
