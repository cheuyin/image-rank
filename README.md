# Image Rank

Reproducible evaluation rig for image-generation models: same prompts across
models/providers, blind human rating, statistical ranking (Bradley–Terry/Elo).
OpenRouter is the first provider; the backend isolates vendors behind one
adapter interface so others can be added without touching the rest.

**Stack:** Python 3.12+ / FastAPI backend · React + TypeScript (Vite) frontend.

**UI:** ranking first: Blind Eval (default screen, auto-queued pairs),
Roster (league seats, suggestions inbox, big-lab watchlist), Prompts
(add/edit the prompt bank), and Leaderboard. There is intentionally
no generation screen: generations are ingested through the backend runs API
below and become blind pairs automatically when a multi-model run completes.

See [`AGENTS.md`](AGENTS.md) for architecture, style, and git conventions.

## Run

Quick start (starts both backend and frontend, auto-picks free ports, stops both on `Ctrl+C`):

```bash
./start.sh
```

Or run them separately:

Backend (http://localhost:8000):

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
cp ../.env.example .env   # then set EVALRIG_OPENROUTER_API_KEY
uvicorn evalrig.main:app --reload --port 8000
```

Frontend (http://localhost:5173, proxies `/api` to the backend):

```bash
cd frontend
npm install
npm run dev
```

## Test / build

```bash
cd backend && pytest && ruff check src tests
cd frontend && npm run build
```

## API

| Endpoint | Description |
|---|---|
| `GET /api/health` | Service status |
| `GET /api/models` | Image models discoverable via the active provider (live OpenRouter catalog out of the box) |
| `GET /api/prompts` | Versioned prompt bank, seeded from `backend/prompts.jsonl` |
| `POST /api/prompts` / `PATCH /api/prompts/{id}` | Add a prompt (id slugified from label if omitted) / edit one (bumps its version; seeding never clobbers newer local edits) |
| `POST /api/runs` | Queue a generation run (pinned endpoints, background execution); `prompt_id` or `prompt_text` |
| `GET /api/runs` / `GET /api/runs/{id}` | Recent runs / one run (poll for status, cost, error) |
| `GET /api/generations` | Stored generations with provenance (`?run_id=`, `?limit=`) |
| `GET /api/images/{filename}` | Stored image bytes by content-hash filename |
| `POST /api/eval/pairs` | Create a blind pair from two generations (same prompt/aspect, different models) |
| `POST /api/eval/pairs/from-run` | Create all cross-model blind pairs for a run |
| `GET /api/eval/pairs` | Open (unvoted) blind pairs; no model identity until voted |
| `POST /api/eval/pairs/{id}/votes` | Record a vote (`A` = left, `B` = right, `tie`, `both-bad`) with optional reasons/note; reveals both models |
| `DELETE /api/eval/pairs/{id}/votes` | Clear a pair's vote (reopens it) |
| `GET /api/leaderboard` | Per-model Bradley–Terry Elo and win rates (one overall ranking), with cost/latency averages |
| `GET /api/roster` | League entries + big-lab watchlist (target size 7) |
| `POST /api/roster/refresh` | Sync catalog: new big-lab text-to-image models become suggestions; vanished slugs auto-retire |
| `GET /api/roster/proposals` | Suggestions inbox + system log (promotions, retirements, failures) |
| `GET /api/roster/proposals/{id}/preview` | Qualifying receipt: opponents, random prompts, generations, estimated cost |
| `POST /api/roster/proposals/{id}/approve` / `.../dismiss` | Start qualifying (background runs) / dismiss candidate permanently |
| `POST /api/roster/labs` / `DELETE /api/roster/labs/{lab}` | Edit the big-lab watchlist |
