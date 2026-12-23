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
able to say — and later re-verify — "for portraits use X, for text rendering
use Y", with the votes, pinned parameters, and spend to back it up.

## Positioning

Reproducibility first. Public leaderboards (Design Arena, vendor benchmarks)
can't be re-checked: prompts, providers, routing, and seeds drift silently.
This rig freezes runs as immutable snapshots — exact model slug, pinned
provider endpoint, parameters, provenance headers, cost, and actual output
dimensions per generation — against a prompt bank split into a dev set and a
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
  (mock transport; no spend in tests). HTTP route for generation not yet wired.
- Frontend mockup: Dashboard, Generate, Blind Eval, Leaderboard views over
  typed mock fixtures; Blind Eval vote + optional reason chips; backend
  health shown live in the shell.
- Conventions in AGENTS.md: layered backend (core → providers → api),
  Chakra v3 frontend, Conventional Commits in logical chunks.

Explicitly not built yet (do not present as fact): prompt-bank persistence,
generation storage, vote persistence, statistics/Elo computation, accounts or
multi-rater support.

Constraints: OpenRouter is the first provider behind a vendor-neutral
interface; new vendors are new adapters. Default backend port 8000 (8011 in
practice on this machine). All runs local; nothing is published.

## Brand Commitments

Name: **image-eval-rig**. Voice in UI copy: plain, direct, specific (buttons
say what happens; mock spend is labelled mock). No visual identity commitments
beyond the existing Chakra v3 dark-default theme.

## Evidence on Hand

- Repo: `README.md`, `AGENTS.md` (architecture/style/git conventions),
  backend tests (provider adapter + API, offline), frontend build.
- Live discovery: 70 OpenRouter image models enumerated through the backend
  during setup; model-level seed support varies (discovered, not assumed).
- Absences: no real generations, votes, or prompt-bank file yet — any
  rankings shown in the UI are mock fixtures and must not be cited as results.

## Product Principles

1. **Reproducibility over speed.** Freeze the run; provenance or it didn't happen.
2. **Blind and held-out honesty.** Models hidden during rating; held-out prompts never tuned against.
3. **No global winner.** Rank per category, with $/image and latency next to quality.
4. **Local and small.** Single-user tool; add platform complexity only when a second rater exists.
