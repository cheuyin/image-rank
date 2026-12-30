# Model Cost Table

Snapshot of recorded image-generation spend across Season 1 (archived mixed-tier
league) and Season 2 (active budget 2K league) as of 2026-12-30.

## Why Budget Tier (`<= $0.03/img` at 2K)

- Season 2 completed **162 / 162 images** across **9 true-2K models** (18
  prompts, `4:3` / `2K`) for **`$3.5683`** (`$0.0220/img` average).
- Running the same **162 images** at Season 1 flagship pricing
  (`black-forest-labs/flux-3-image` at `$0.1000/img`) would have cost
  **`$16.20`** (**4.5x more**).
- Put differently, the entire 9-model Season 2 sweep cost about the same as
  just **36 images** from `flux-3-image`, while still delivering true 2K output
  (`1840x1376` to `2368x1776`), zero moderation refusals, and fast runs
  (`5.8s` avg on `meta/muse-image-2`, `6.9s` avg on `flux-3-1-image` low).

## Season 2: Budget 2K League (Active, `backend/data/image-rank.db`)

| Category | Images | Total Cost (USD) |
| --- | ---: | ---: |
| Evaluation runs (`generations`) | 162 | `$3.5683` |
| Current prompt samples (`prompts.sample_cost_usd`) | 18 | `$0.1800` |
| **Total recorded in Season 2 DB** | **180** | **`$3.7483`** |

### Per-Model Spend (Season 2, sorted by total cost descending)

| Model | Images | Avg Cost (USD) | Total Cost (USD) | Avg Latency | Output Size |
| --- | ---: | ---: | ---: | ---: | --- |
| `sourceful/riverflow-v2.5-fast` | 18 | `$0.0316` | `$0.5695` | `54.5s` | `2048x1536` |
| `qwen/qwen-image-3` | 18 | `$0.0300` | `$0.5400` | `68.4s` | `2048x1536` |
| `black-forest-labs/flux-3-1-image` (`quality=low`) | 18 | `$0.0300` | `$0.5400` | `6.9s` | `2309x1732` |
| `tencent/hy-image-v3.5-preview` | 18 | `$0.0240` | `$0.4320` | `18.3s` | `2048x1536` |
| `minimax/minimax-h3-image` | 18 | `$0.0222` | `$0.3996` | `16.3s` | `2368x1760` |
| `qwen/qwen-image-2.1-turbo` | 18 | `$0.0184` | `$0.3312` | `15.7s` | `2048x1536` |
| `bytedance-seed/seedream-5-0-flash` | 18 | `$0.0180` | `$0.3240` | `14.6s` | `2048x1536` |
| `black-forest-labs/flux-3-image-klein` | 18 | `$0.0140` | `$0.2520` | `10.7s` | `2368x1776` |
| `meta/muse-image-2` | 18 | `$0.0100` | `$0.1800` | `5.8s` | `1840x1376` (WebP) |

*Note:* `sourceful/riverflow-v2.5-fast` averaged `$0.0316` despite its `$0.0210`
catalog listing because of two ~3x spikes (`$0.0656` on `instr-five-paradox`,
`$0.0608` on `logic-puddle`). See [`findings.md`](findings.md) for details.

## Season 1: Mixed-Tier League (Archived, `backend/data/archive/season-1-mixed.db`)

| Category | Images | Total Cost (USD) |
| --- | ---: | ---: |
| Evaluation runs (`generations`) | 167 | `$9.2261` |
| Prompt samples (`prompts.sample_cost_usd`) | 24 | `$0.5400` |
| **Total recorded in Season 1 DB** | **191** | **`$9.7661`** |

### Per-Model Spend (Season 1, sorted by total cost descending)

| Model | Images | Avg Cost (USD) | Total Cost (USD) | Avg Latency | Output Size |
| --- | ---: | ---: | ---: | ---: | --- |
| `black-forest-labs/flux-3-image` | 23 | `$0.1000` | `$2.3000` | `22.1s` | `2368x1776` |
| `x-ai/grok-imagine-image-2.0` | 24 | `$0.0800` | `$1.9200` | `76.0s` | `2368x1776` |
| `openai/gpt-image-2.6-sunburst` | 24 | `$0.0736` | `$1.7666` | `53.4s` | `1536x1152` |
| `google/gemini-nano-banana-3` | 24 | `$0.0605` | `$1.4525` | `16.0s` | `2336x1752` |
| `bytedance-seed/seedream-5-5` | 24 | `$0.0350` | `$0.8400` | `24.9s` | `2048x1536` |
| `microsoft/mai-image-2.6` | 24 | `$0.0295` | `$0.7070` | `21.3s` | `1024x768` |
| `meta/muse-image-2` | 24 | `$0.0100` | `$0.2400` | `6.4s` | unknown (WebP) |

## Notes

- `black-forest-labs/flux-3-image` had 23 images in Season 1 because
  `illus-scifi` hit a reproducible BFL content-moderation block (HTTP 400).
- `openai/gpt-image-2.6-sunburst` is token-billed and spiked on 4 of 24 prompts
  (`6,514` image output tokens vs `1,629` normal). See
  [`findings.md`](findings.md) for generation IDs and billing details.
