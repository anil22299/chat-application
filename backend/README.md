# Chat App Backend

Production-style Node server: **REST API** (Express) + **WebSocket** on one port.

## Structure

- **`config/`** — Env and app config
- **`routes/`** — API route definitions (e.g. `auth.routes.js`)
- **`controllers/`** — Request/response; calls services
- **`services/`** — Business logic; **all DB access** (e.g. `auth.service.js`)
- **`db/`** — MySQL pool and schema
- **`middleware/`** — Error handler, validation
- **`ws/`** — WebSocket chat (attach to HTTP server)
- **`app.js`** — Express app
- **`server.js`** — Starts HTTP server, mounts Express + WS

## Setup

1. **Install dependencies**
   ```bash
   cd backend && npm install
   ```

2. **Database**
   - Create MySQL DB and table (see `db/schema.sql`).
   - Copy `backend/.env.example` to `backend/.env` and set:
     - `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`

3. **Run**
   ```bash
   npm run dev   # watch mode
   npm start     # production
   ```

## Endpoints

| Method | Path | Body | Description |
|--------|------|------|-------------|
| GET | `/health` | — | Health check |
| POST | `/api/auth/login` | `{ country_code, phone_number }` | Login by phone |
| POST | `/api/auth/signup` | `{ country_code, phone_number, display_name, about? }` | Register user |

- **WebSocket:** `ws://localhost:8080/ws` (same server, path `/ws`)

## Env (production)

- `NODE_ENV=production`
- `PORT` — HTTP + WS port (default 8080)
- `DB_*` — MySQL credentials
- `CORS_ORIGINS` — Comma-separated allowed origins
