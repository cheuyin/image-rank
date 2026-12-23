# image-eval-rig

Reproducible evaluation rig for image-generation models: same prompts across
models/providers, blind human rating, statistical ranking (Bradley–Terry/Elo).
OpenRouter is the first provider; the backend isolates vendors behind one
adapter interface so others can be added without touching the rest.

**Stack:** Python 3.12+ / FastAPI backend · React + TypeScript (Vite) frontend.

See [`AGENTS.md`](AGENTS.md) for architecture, style, and git conventions.

## Run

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
