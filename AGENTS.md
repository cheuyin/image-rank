# AGENTS.md: Image Rank

## Project

Image-model evaluation rig: generate images from a fixed prompt bank via
multiple providers (OpenRouter first), blind-rate them, and rank models with
statistics: reproducibly. Python/FastAPI backend + React/TypeScript frontend.

## Architecture (enforce this)

High cohesion, low coupling, single responsibility. Dependencies point
**inward only**; outer layers may import inner layers, never the reverse.

```
backend/src/evalrig/
  main.py            # app factory + entrypoint only; no business logic
  core/              # config, logging: no imports from api/ or providers/
    config.py        # pydantic settings, env parsing
  providers/         # vendor adapters behind one interface
    base.py          # ImageProvider protocol + request/result types (domain)
    openrouter.py    # OpenRouter HTTP adapter; knows nothing about FastAPI
  api/               # HTTP layer: routes + schemas only
    app.py           # create_app() wiring (FastAPI construction)
    routes/          # one router per resource: health.py, models.py
    schemas.py       # request/response DTOs
  services/          # use-cases (added as features land): orchestrate
                     # providers + storage; no HTTP, no vendor types leak out
tests/               # pytest; mirrors package layout
```

Rules:

- One module = one responsibility. If a file needs "and" to describe it, split it.
- `providers/base.py` defines the contract (`ImageProvider` protocol). New
  vendors = new adapter file; callers never import vendor modules directly.
- Routes parse/validate and delegate to services or providers: no logic in routes.
- No global mutable state; pass dependencies explicitly (FastAPI `Depends`,
  constructor args). App factory (`create_app`) accepts overrides for tests.
- Vendor quirks (param support, routing, signed-URL expiry) live **inside the
  adapter**, documented there: nowhere else.

Frontend (`frontend/src/`) mirrors this. UI framework is **Mantine 9**
(React 19, Vite, PostCSS):

```
api/client.ts     # typed fetch wrapper; only place that knows URLs/proxy
types.ts          # shared API types mirroring backend schemas
theme.ts          # createTheme theme (monochrome ink palette; dark + light)
theme.module.css  # shared component overrides (dialog titles, etc.)
global.css        # scrollbar, selection, sr-only, and keyframe animations
hooks/            # stateful logic hooks (useEvalSession, useRoster, …)
utils/            # pure formatters/helpers, no React
mock/             # typed mock fixtures by domain: models.ts, prompts.ts, eval.ts
views/            # one screen per file: BlindEvalView, PromptsView, …
components/       # presentational app components + co-located *.module.css
App.tsx           # AppShell wiring hooks to views (<200 lines)
```

Frontend structure rules (enforceable, not aspirational):

- **Size budgets:** view files target ≤300 lines, `App.tsx` ≤200. Crossing a
  budget means extracting in the same commit, not later. Check:
  `wc -l frontend/src/views/*.tsx frontend/src/App.tsx`
- **Hooks own state:** any logic block over ~40 lines, or a second `useEffect`
  in a view, becomes a hook in `hooks/`. Views receive data + callbacks;
  no handler bodies inline in JSX props.
- **Subcomponents per section:** repeated or visually distinct blocks (cards,
  form sections, dialogs, list rows) become components in `components/` or a
  co-located file, named for what they render.
- **No suppressions:** no `eslint-disable`, `@ts-ignore`, or `as any` in app
  code. Fix hook deps with `useCallback`/`useMemo`, not comments.
- `mock/` splits by domain file as it grows; one fixture file per domain
  (models, prompts, eval), never a single god-file.

Mantine rules:

- 60-30-10 color-theory palette: pure gallery white canvas / soft cool-slate
  sidebar rail (`#f1f5f9` light, `#080a10` dark) with Royal Indigo
  accent (`primaryColor: 'indigo'`, `primaryShade: { light: 6, dark: 6 }`,
  `autoContrast: true`) over cool-slate neutrals; one filled primary action per
  view, secondary actions use `variant="default"`.
- Styles live in CSS modules (`*.module.css`) using Mantine CSS variables and
  `light-dark()` (PostCSS via `postcss-preset-mantine`); avoid inline `style`
  objects for layout.
- Notifications use `@mantine/notifications` (`notifications.show`).
- Show/hide responsively with `hiddenFrom` / `visibleFrom`; keep icon-only
  `ActionIcon`s labelled with `aria-label`.
- Agent knowledge sources, in order: the `mantine-*` skills
  (`~/.agents/skills/mantine-*`), the Mantine MCP server
  (`@mantine/mcp-server`, wired in `~/.gemini/config/mcp_config.json`), then
  https://mantine.dev/. Library code calls the REST API directly; MCP is a
  dev-time aid only, never a runtime dependency.

## Copy rules

- No em dashes anywhere: code comments, docstrings, docs, and UI copy.
  Use commas, colons, parentheses, periods, or sentence splits instead.
  En dash is fine for ranges and missing-value placeholders. (This rule
  applies to text added after it too; check with a literal search for
  the em dash character before committing copy-heavy changes.)

## Python style

- Type hints everywhere on public functions; `from __future__ import annotations`
  not needed on 3.12+. Prefer `dataclasses`/pydantic models over loose dicts
  across layer boundaries.
- Pure/fast logic in `domain`/`services`; I/O at the edges (providers, api).
- Fail loud: raise specific exceptions (`ProviderError`, …); never swallow.
- No prints: `logging` via `core/logging.py` when needed.
- `ruff` clean (config in `pyproject.toml`). Line length 100.

## OpenRouter rules (from the images skill/docs: verify live, don't guess)

- Images use `POST /api/v1/images`, **not** `/chat/completions`.
- Discover capabilities first: `GET /api/v1/images/models` and per-endpoint
  `/api/v1/images/models/{author}/{slug}/endpoints`. Only send parameters an
  endpoint lists in `supported_parameters` (e.g. `seed` is not universal).
- For reproducible eval runs, pin routing: `provider.only`/`order` +
  `allow_fallbacks: false`.
- `response_format: "url"` signed URLs expire in 24h: download bytes
  immediately, hash/store them, never persist the URL as the asset.
- Record per generation: model slug, provider (`X-Provider-Name`),
  `X-Generation-Id`, `usage.cost`, actual output dimensions.
- API key comes from `EVALRIG_OPENROUTER_API_KEY` (env only, server-side).
  Never hardcode, never commit `.env`.

## Findings log

- Record noteworthy empirical discoveries in [`docs/findings.md`](docs/findings.md)
  whenever they come up: unexpected billing spikes, hidden vendor tiers,
  content-moderation false positives, endpoint/parameter quirks, or eval
  anomalies.
- Date each entry and cite concrete evidence (model slug, generation ID,
  token counts, cost, latency, dimensions) rather than guesses.

## Git convention

- **Conventional Commits:** `<type>(<scope>): <summary>`
  - Types: `feat`, `fix`, `docs`, `chore`, `test`, `refactor`, `style`, `build`, `ci`
  - Scopes: `backend`, `frontend`, `repo`, or a feature name (`eval`, `runs`, …)
  - e.g. `feat(backend): add OpenRouter image provider adapter`
- **Logical chunks:** one commit = one reviewable, revertable change.
  Don't mix refactor + feature, or backend + frontend, in one commit.
  If `git revert` of the commit would break unrelated work, split it.
- **Approval before committing:** build one commit-sized chunk, run its
  checks, then stop and present a summary, key diff notes, and the proposed
  commit message. Do not commit or start the next chunk until explicitly
  approved.
- Commit only when tests/build for that chunk pass.
- Never commit: `.env`, `node_modules/`, `.venv/`, generated images, DB files.
- Branches (when needed): `feat/<slug>`, `fix/<slug>`, merged via PR; `main` stays green.
- Small imperative summary ≤ 72 chars; body explains *why* when non-obvious.

## Commands

```bash
# backend
cd backend && uv sync --extra dev
uv run uvicorn evalrig.main:app --reload --port 8000
uv run pytest

# frontend (Vite proxies /api → localhost:8000)
cd frontend && npm install && npm run dev   # http://localhost:5173
npm run build                                # typecheck + production build
```

## Definition of done

- Backend: `pytest` green, `ruff check` clean.
- Frontend: `npm run build` and `npm run lint` green (includes `tsc`); no file
  over its size budget (see Frontend structure rules) without extraction in
  the same commit.
- New provider behaviour: unit-tested with a mock transport: no live API
  calls in tests, no API spend in CI.
- Docs/config touched in the same commit as the change they describe.
