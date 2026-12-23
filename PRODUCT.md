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
per category with cost and latency alongside quality. Success is waking up
able to say: and later re-verify: "for portraits use X, for text rendering
use Y", with the votes, pinned parameters, and spend to back it up.

## Positioning

Reproducibility first. Public leaderboards (Design Arena, vendor benchmarks)
can't be re-checked: prompts, providers, routing, and seeds drift silently.
This rig freezes runs as immutable snapshots: exact model slug, pinned
provider endpoint, parameters, provenance headers, cost, and actual output
dimensions per generation: against a prompt bank split into a dev set and a
held-out set that is never tuned against. A neighboring product could copy a
rating; it cannot truthfully copy a frozen, re-runnable measurement.

## Operating Context

Local development machine, browser-based dashboard (React/TS frontend,
FastAPI backend). Workflow: curate/select prompts → generate across models →
blind-rate pairs (vote + optional reason) → read per-category rankings →
pick a model for real project work. API spend is the user's own OpenRouter
key (env-only, never committed); mock mode exists so UI work costs nothing.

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
  `backend/prompts.jsonl` (dev + held-out), served at `GET /api/prompts`.
- Blind eval persisted: cross-model pairs from a run's generations
  (`POST /api/eval/pairs`, `.../from-run`), served blind with no model
  identity until a vote (`POST /api/eval/pairs/{id}/votes`) reveals it.
  Votes carry optional reason codes and a note.
- Statistics: per-category Bradley–Terry strengths and win rates from
  decided votes at `GET /api/leaderboard` (ties count half; both-bad
  counts as rated without moving strengths). Dashboard and Leaderboard
  views render these plus recent runs from `GET /api/runs`.
- Frontend: Dashboard, Generate, Prompts, Blind Eval, and Leaderboard
  views over the real API; typed mock fixtures remain only as the offline
  fallback for the model catalog and prompt bank. Backend health shown
  live in the shell.
- Conventions in AGENTS.md: layered backend (core → providers → api),
  Chakra v3 frontend, Conventional Commits in logical chunks.

Explicitly not built yet (do not present as fact): accounts or multi-rater
support. No live-provider generation has been run through the rig yet
(only mock-transport tests and live model discovery), so end-to-end live
behavior is unverified until a first real run is made.

Constraints: OpenRouter is the first provider behind a vendor-neutral
interface; new vendors are new adapters. Default backend port 8000 (8011 in
practice on this machine). All runs local; nothing is published.

## Brand Commitments

Name: **LensBench**. Voice in UI copy: plain, direct, specific (buttons
say what happens; mock spend is labelled mock). No visual identity commitments
beyond the existing Chakra v3 dark-default theme.

## Evidence on Hand

- Repo: `README.md`, `AGENTS.md` (architecture/style/git conventions),
  backend tests (provider adapter + API, offline), frontend build.
- Live discovery: 70 OpenRouter image models enumerated through the backend
  during setup; model-level seed support varies (discovered, not assumed).
- Backend test suite covers provider adapter, generation runs, eval
  pairs/votes, and statistics with a fake provider (no spend in tests).
- Absences: no live generation or vote has been recorded yet, so the
  leaderboard is empty until the first real run is blind-rated; do not
  cite empty or fixture-derived figures as results.

## Product Principles

1. **Reproducibility over speed.** Freeze the run; provenance or it didn't happen.
2. **Blind and held-out honesty.** Models hidden during rating; held-out prompts never tuned against.
3. **No global winner.** Rank per category, with $/image and latency next to quality.
4. **Local and small.** Single-user tool; add platform complexity only when a second rater exists.
