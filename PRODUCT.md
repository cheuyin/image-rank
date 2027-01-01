# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

One person, locally: a solo developer/creator who builds with image-generation
models and needs to choose among them from evidence rather than vendor claims
or public crowd leaderboards. Single rater; runs on the developer's own
machine. (Confirmed in init interview; no team or public audience assumed
until a second rater actually appears.)

## Product Purpose

A reproducible evaluation rig for image-generation models: run a fixed prompt
bank across multiple models/providers, rate results blind, and rank models
with cost and latency alongside quality. Success is waking up
able to say: and later re-verify: "for portraits use X, for text rendering
use Y", with the votes, pinned parameters, and spend to back it up.

## Positioning

Reproducibility first. Public leaderboards (Design Arena, vendor benchmarks)
can't be re-checked: prompts, providers, routing, and seeds drift silently.
This rig freezes runs as immutable snapshots: exact model slug, pinned
provider endpoint, parameters, provenance headers, cost, and actual output
dimensions per generation, against a fixed prompt bank. A neighboring product could copy a
rating; it cannot truthfully copy a frozen, re-runnable measurement.

## Operating Context

Local development machine, browser-based ranking surface (React/TS frontend,
FastAPI backend). Workflow: open Blind Eval → the queue is always ready with
cross-model pairs from ingested generations → blind-rate (vote + optional
reason) → read the rankings → pick a model for real project work.
Batch eval generation stays in the backend runs API (OpenRouter key env-only,
never committed) and pairs automatically, while the **Generate** view
(`#/generate`) provides isolated ad-hoc single-image testing with a 7-day
rolling history.

## Capabilities and Constraints

Confirmed today:

- Live model discovery through the backend (`GET /api/models`) against the
  real OpenRouter catalog; provider capabilities (e.g. seed support) are
  discovered per endpoint, never assumed.
- OpenRouter generation adapter implemented and unit-tested offline
  (mock transport; no spend in tests). `POST /api/runs` executes runs with
  pinned endpoints in the background; generations persist with provenance
  (provider, generation id, cost, latency, actual dimensions) and image
  bytes stored by content hash, served at `GET /api/images/{filename}`.
- Prompt bank persisted: seeded idempotently from the versioned
  `backend/prompts.jsonl`, served at `GET /api/prompts`.
- Blind eval persisted: cross-model pairs from a run's generations
  (`POST /api/eval/pairs`, `.../from-run`), served blind with no model
  identity until a vote (`POST /api/eval/pairs/{id}/votes`) reveals it.
  Votes are one gesture (A/B/tie/both-bad); the UI collects no reasons or notes.
- Statistics: Bradley–Terry strengths and win rates (one overall ranking) from
  decided votes at `GET /api/leaderboard` (ties count half; both-bad
  counts as rated without moving strengths). The Leaderboard view renders
  these and refills the eval queue from recent completed runs.
- Roster league (target 7 seats, tracked in the DB): catalog sync proposes
  new big-lab text-to-image models as inbox candidates; approving one (after
  a confirm-with-receipts preview) runs a qualifying mini-league against the
  champion and median on 3 random prompts. Pass (top-half, playoff on tie)
  fills a vacancy or swaps last place; fail archives. Vanished slugs
  auto-retire with a log entry. No manual seat moves.
- Direct test generations (`test_generations` table + `data/test_images/`):
  dynamic per-endpoint options and pre-call cost estimation, async background
  execution (`202` + polling) surviving tab reloads, download with sanitized
  filenames, manual delete, and 7-day rolling auto-expiry. Isolated from blind
  eval queues and leaderboard stats.
- Frontend: ranking-first UI with five views: Blind Eval (default
  screen; auto-queued pairs, auto-refilling), Roster (league, suggestions
  inbox, big-lab watchlist), Prompts (add/edit the bank; edits bump the
  prompt version so seeding never clobbers them), Leaderboard, and Generate
  (isolated ad-hoc testing). Model display names come from a small fixture map
  in `constants/models.ts`. Backend health shown live in the shell.
- Conventions in AGENTS.md: layered backend (core → providers → api),
  Mantine 9 frontend, Conventional Commits in logical chunks.

Explicitly not built yet (do not present as fact): accounts or multi-rater
support, and a batch eval-run UI (the backend runs API remains the eval
ingestion path). Live-provider generations have been run through the rig
(first runs 2026-12-23), with blind votes recorded and a populated
leaderboard.

Constraints: OpenRouter is the first provider behind a vendor-neutral
interface; new vendors are new adapters. Default backend port 8000 (8011 in
practice on this machine). All runs local; nothing is published.

## Brand Commitments

Name: **Image Rank**. Voice in UI copy: plain, direct, specific (buttons
say what happens; mock spend is labelled mock). No visual identity commitments
beyond the existing Mantine 9 theme (Royal Indigo accent, dark and light modes).

## Evidence on Hand

- Repo: `README.md`, `AGENTS.md` (architecture/style/git conventions),
  backend tests (provider adapter + API, offline), frontend build.
- Live discovery: 70 OpenRouter image models enumerated through the backend
  during setup; model-level seed support varies (discovered, not assumed).
- Backend test suite covers provider adapter, generation runs, eval
  pairs/votes, and statistics with a fake provider (no spend in tests).
- Live data on hand: completed runs for text-1, illustration-1, and
  portrait-1 across 3 models each (plus one custom prompt), with several
  blind votes cast; leaderboard entries exist but are provisional (far
  below 50 rated pairs) and must not be cited as settled rankings.

## Product Principles

1. **Reproducibility over speed.** Freeze the run; provenance or it didn't happen.
2. **Blind honesty.** Models hidden during rating; frozen prompt snapshots keep every run re-checkable.
3. **One ranking.** Every model ranked on the same blind evidence, $/image and latency next to quality. (Per-category rankings were cut for simplicity; the prompt mix is the test set, not a ranking axis.)
4. **Local and small.** Single-user tool; add platform complexity only when a second rater exists.
