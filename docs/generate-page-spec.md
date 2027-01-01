# Spec: Generate Page (`#/generate`)

Ad-hoc page for testing any OpenRouter image model outside blind eval and rankings.

## Scope

- Choose any model from `GET /api/models`.
- Choose `quality` and `aspect_ratio` dynamically from the model's endpoint, plus
  a conditional `resolution` dropdown shown only when exposed (default `2K` if
  supported, else first option), since tiered models vary 4x to 18x in price.
- Show estimated cost before generating.
- Generate asynchronously via background job + polling so in-flight calls survive
  tab reloads and can run concurrently.
- Inspect results with provenance (dimensions, billed vs estimated cost, latency,
  provider, generation ID) and download with a clean filename and true extension.
- Browse a plain newest-first 7-day rolling history grid with manual delete on
  completed or failed items alongside 7-day auto-expiry.

**Non-goals (v1):** batch/multi-model runs, image-to-image inputs, sending to
blind eval, custom routing overrides, history search/filter bar, pinning images
past 7 days, multi-user auth.

## Isolation & Retention

Follow the `prompt_service.py` precedent: never write test images to
`generations`, `generation_runs`, `eval_pairs`, or `data/images/`.

- Table `test_generations` (Alembic migration): `id`, `model_slug`, `provider_name`,
  `provider_slug`, `prompt_text`, `aspect_ratio`, `resolution`, `quality`, `status`
  (`queued | running | completed | failed`), `error` (null), `width`, `height`,
  `image_filename` / `sha256` (null until done, not unique), `media_type`,
  `estimated_cost_usd`, `cost_usd`, `latency_ms`, `provider_generation_id`,
  `created_at` (UTC, indexed), `completed_at` (UTC, null).
- Files & cleanup: `data/test_images/{sha256}.{ext}` (`test_image_retention_days = 7`).
  Filter `created_at >= now_utc - 7d` on read; purge expired rows on startup, after
  generation, and on list. Unlink files only when unreferenced by remaining rows.
  On startup, mark leftover `queued`/`running` rows as `failed`.

## Backend

- **Provider (`providers/base.py`, `providers/openrouter.py`):** additively add
  `parameter_values: dict[str, tuple[str, ...]]` and `pricing_rows: tuple[PricingRow, ...]`
  to `EndpointInfo`. Existing callers stay unchanged.
- **Cost estimator (`services/cost_estimator.py`):** pure helper returning
  `estimate_kind` in `exact | range | historical | token_rate | unknown`:
  exact `(quality, resolution)` variant or flat price; partial match as `range`;
  token-billed (e.g. `gpt-image-2.6-sunburst`) as `historical` avg/range from local
  DB or `token_rate` (`$/output token`). Never show `$0.000` for unknown prices.
- **Service (`services/test_generation_service.py`):** TTL-cached endpoint lookup
  (5 min, per instance), pins primary endpoint (`allow_fallbacks=False`), rejects
  unsupported enum values (`422`), inserts `queued` row, executes in background
  (`queued -> running -> completed | failed`), stores error text (`400`/`402`/`429`,
  timeouts, `5xx`), saves image, and purges expired rows.
- **Routes (`api/routes/test_generations.py`):**
  - `GET /api/models/options?model={slug}`: supported params and provider info.
  - `GET /api/models/estimate?model={slug}&quality=...&resolution=...&aspect_ratio=...`
  - `POST /api/test-generations`: queues row and dispatches `BackgroundTasks` (`202`).
  - `GET /api/test-generations/{id}`: single item status/result (`404` if missing).
  - `GET /api/test-generations?limit=100`: 7-day history (incl. active/failed), newest first.
  - `DELETE /api/test-generations/{id}`: deletes `completed`/`failed` item (`204`,
    `404` if missing, `409` if `queued`/`running`) and unlinks orphaned file.
  - `GET /api/test-images/{filename}?download=1`: strict SHA-256 regex; serves from
    `data/test_images/` with sanitized `Content-Disposition: attachment`.

## Frontend (Mantine 9)

- Add `#/generate` in `hooks/useHashView.ts`, nav item in `components/navItems.ts`,
  and update footer copy in `App.tsx`.
- **2-column workspace** (`GenerateControls` + `GenerateResult`):
  - Controls: searchable model `Select`, prompt `Textarea` (`Mod+Enter`), dynamic
    `aspect_ratio`, `quality` (disabled if unsupported), conditional `resolution`
    (default `2K` else first option), cost estimate readout, single filled
    `Generate image` button (concurrent runs allowed after `202` returns).
  - Result: empty, `queued`/`running` (live elapsed timer), `failed` (`Alert`),
    or `completed` image with zoom modal, **Download**, **Reuse settings**,
    **Copy prompt**, **Delete**, and provenance strip.
- **7-day history** (`GenerateHistory`): plain newest-first grid (no filter bar),
  status badge, model, params, actual cost, relative age, manual **Delete** on
  completed/failed items; click loads into Result stage. Reload resumes polling.
- **Modules:** `useGenerate.ts` (polls while any item is `queued`/`running`),
  `GenerateView.tsx`, `GenerateControls.tsx`, `GenerateResult.tsx`,
  `GenerateHistory.tsx` (within `AGENTS.md` budgets).

## Verification

- **Backend (offline):** endpoint parsing, 5 cost-estimate modes, eval/leaderboard
  isolation, duplicate `sha256`, async lifecycle (`queued -> running -> completed/failed`),
  startup recovery, 7-day purge ref-safety, `DELETE` (`204`, `409` active, orphan
  unlink), and route status/download/traversal checks.
- **Frontend:** `npm run build`, `npm run lint`, and `wc -l` budget check.
