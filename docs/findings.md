# Empirical Findings

Dated lab notebook of noteworthy discoveries from live Image Rank runs:
pricing surprises, hidden vendor tiers, moderation false positives, provider
quirks, and eval methodology anomalies. Every entry records concrete evidence
(model slug, generation IDs, costs, latencies, dimensions) so claims stay
verifiable.

## 2026-12-24: Hidden 4x billing tier on `openai/gpt-image-2.6-sunburst`

Even with pinned provider routing (`provider.only: ["openai"]`), identical
request params (`aspect_ratio: "4:3"`, no `quality` or `resolution`), and
identical output dimensions (`1536x1152`), `openai/gpt-image-2.6-sunburst`
billed in two discrete tiers across the 24-prompt run:

| Tier | Count | Image output tokens | Latency | Total cost |
| --- | --- | --- | --- | --- |
| Normal | 20 / 24 | `1,629` (`$0.04887`) | `29.7s to 49.4s` | `$0.0491 to $0.0492` |
| Spiked | 4 / 24 | `6,514` (`$0.19542`, 3.999x) | `95.4s to 119.4s` | `$0.19572 to $0.19574` |

Verified directly via OpenRouter `get-generation`:
- Normal example (`portrait-lifestyle-1`): `gen-img-1798156486-62832nt5iRVOEpaK2W7H` (`60` prompt tokens, `1,629` image output tokens, `28.9s`, `$0.04917`).
- Spiked example (`portrait-scifi`): `gen-img-1798171134-GTk2XTKtWvGWHP0H8XBW` (`63` prompt tokens, `6,514` image output tokens, `118.4s`, `$0.195735`).
- Spiked example (`world-ghibli`): `gen-img-1798156864-cLpprwzGOlJ4cbZKK4uC` (`60` prompt tokens, `6,514` image output tokens, `113.2s`, `$0.19572`).

The 4 prompts that escalated were `world-ghibli`, `portrait-ghibli`,
`portrait-scifi`, and `stress-lifestyle-1`. Similarly dense prompts
(`illus-ghibli-1`, `text-scifi-1`, `stress-scifi`) stayed at `1,629` tokens.

**Takeaway:** OpenRouter does not expose a `quality` parameter for
`openai/gpt-image-2.6-sunburst`, so OpenAI selects the tier server-side under
`quality="auto"` without a published rule. The extra `+$0.59` across 4 prompts
pushed the batch right up against our `$7.08` balance and triggered `HTTP 402`
on 3 late `grok` calls. Always budget headroom for token-billed image models
even when output dimensions look fixed.

*(Update 2026-12-31: live OpenRouter endpoint metadata for
`openai/gpt-image-2.6-sunburst` now exposes `quality` with values
`["auto", "low", "medium", "high", "xhigh", "max"]`, plus passthrough
`complexity` and `moderation`. Backend `model_params.quality` forwarding was
added in `c7f5b9d`, so future runs can pin `quality` explicitly.)*

## 2026-12-24: `HTTP 402` triggered despite `$0.43` remaining balance

With `$0.4295` remaining on OpenRouter (`get-credits`: `total_credits: 70`,
`total_usage: 69.570501291`), all 4 retry calls returned `HTTP 402`
(`"Insufficient credits"`) immediately:
- 3 x `x-ai/grok-imagine-image-2.0` (`$0.08` each, `$0.24` total)
- 1 x `black-forest-labs/flux-3-image` (`$0.10` each)

Even though actual cost was well below `$0.43`, OpenRouter's pre-authorization
check blocks image requests once remaining balance drops this low. Keep at
least `~$1` to `$2` of headroom on the account when running image batches.

## 2026-12-24: BFL moderation false positive on `illus-scifi`

`black-forest-labs/flux-3-image` returned `HTTP 400` with
`"Black Forest Labs blocked this request through content moderation."` on
`illus-scifi` (an isometric orbital greenhouse cutaway with hydroponic beds and
an orange cat asleep on a console). Reproduced identically on a retry after
topping up credits. All 6 other active roster models generated the prompt
without issue.

## 2026-12-24: Endpoint pricing vs actual billed cost discrepancies

Two catalog listings understated real per-image cost at `4:3` / `2K`:
- `black-forest-labs/flux-3-1-image` listed `$0.01125` baseline on the
  endpoint summary, but billed `$0.0225` per `4:3` sample image (24 samples =
  `$0.5400`).
- `black-forest-labs/flux-3-image` listed `$0.041` on the first pricing row
  (its `768` variant), while actual variant prices are `$0.048` (`1k`),
  `$0.070` (`1.5k`), `$0.100` (`2k`), and `$0.607` (`4k`).
- `bytedance-seed/seedream-5-5` billed `$0.020` on an earlier `2K` run but
  `$0.035` (`high_resolution` variant) across all 24 prompts in this sweep.

Always read all `pricing[].variant` rows (and confirm with one live test call
for token-billed models) before estimating batch spend.

## 2026-12-24: `meta/muse-image-2` WebP dimensions not parsed

`meta/muse-image-2` returns `image/webp` bytes, while `_dimensions()` in
`backend/src/evalrig/providers/openrouter.py` only parses PNG and JPEG headers,
leaving `width` and `height` as `null` in `generations`.

## 2026-12-24: 24-prompt sweep baseline (`4:3` / `2K`)

167 of 168 planned generations completed across 24 prompts (`$9.2261` total
spend, `498` of `504` blind pairs created, `0` missing files):

| Model | Completed | Avg cost | Total cost | Avg latency | Output size |
| --- | --- | --- | --- | --- | --- |
| `meta/muse-image-2` | 24 / 24 | `$0.0100` | `$0.2400` | `6.4s` | unknown (WebP) |
| `microsoft/mai-image-2.6` | 24 / 24 | `$0.0295` | `$0.7070` | `21.3s` | `1024x768` |
| `bytedance-seed/seedream-5-5` | 24 / 24 | `$0.0350` | `$0.8400` | `24.9s` | `2048x1536` |
| `google/gemini-nano-banana-3` | 24 / 24 | `$0.0605` | `$1.4525` | `16.0s` | `2336x1752` |
| `openai/gpt-image-2.6-sunburst` | 24 / 24 | `$0.0736` | `$1.7666` | `53.4s` | `1536x1152` |
| `x-ai/grok-imagine-image-2.0` | 24 / 24 | `$0.0800` | `$1.9200` | `76.0s` | `2368x1776` |
| `black-forest-labs/flux-3-image` | 23 / 24 | `$0.1000` | `$2.3000` | `22.1s` | `2368x1776` |

Lone missing cell: `illus-scifi` on `black-forest-labs/flux-3-image`
(reproducible HTTP `400` moderation false positive from Black Forest Labs).

*(Running the remaining 18 prompts with LPT slowest-first scheduling at max 3
concurrent calls per model and 12 globally cut runtime sharply compared to
Wave 1's sequential `3.6 min/prompt`.)*

## 2026-12-30: Token-billed 2K smoke test (`minimax-h3-image` & `hy-image-v3.5-preview`)

Ran 6 prompts (1 per category: `craft-lifestyle`, `illus-lifestyle`,
`portrait-lifestyle-1`, `stress-lifestyle-1`, `text-scifi-1`, `world-scifi-1`)
at `4:3` / `2K` on both token-billed candidates via OpenRouter (`$0.2769` total
spend across 12 images):

| Model | Avg cost | Min / Max cost | Total tokens (avg) | Avg latency | Output size |
| --- | --- | --- | --- | --- | --- |
| `minimax/minimax-h3-image` | `$0.0222` | `$0.0209 / $0.0238` | `6,977` (`6,444–7,680`) | `15.7s` | `2368x1760` JPEG |
| `tencent/hy-image-v3.5-preview` | `$0.0240` | `$0.0240 / $0.0240` | `15,074` (`15,066–15,084`) | `22.0s` | `2048x1536` PNG |

Both models stayed solidly **under `$0.03`/img (Budget tier)** at true 2K+
resolution. Notably:
- `tencent/hy-image-v3.5-preview` billed a flat `$0.024000` on all 6/6 calls
  (exact equivalent of `15,000` output image tokens at `$0.0000016/tok`, plus
  66 to 84 unbilled prompt tokens).
- `minimax/minimax-h3-image` varied modestly per prompt (`$0.0209` on
  `illus-lifestyle` to `$0.0238` on `text-scifi-1`), emitting `6,444` to `7,680`
  total tokens at `2368x1760`.

## 2026-12-30: Season 2 budget sweep baseline (`9 models x 18 prompts`, `4:3` / `2K`, `k = 2`)

161 of 162 planned generations completed in the initial pass (`427.9s`,
`$3.5428`), and retrying the lone transient Sourceful `HTTP 502` on
`mod-wine-crime-scene` brought the sweep to **162 / 162 images** (`$3.5683`
total, `162` balanced blind pairs, `0` null dimensions, `0` moderation
refusals):

| Model | Completed | Avg cost | Total cost | Avg latency | Output size |
| --- | --- | --- | --- | --- | --- |
| `meta/muse-image-2` | 18 / 18 | `$0.0100` | `$0.1800` | `5.8s` | `1840x1376` (WebP) |
| `black-forest-labs/flux-3-image-klein` | 18 / 18 | `$0.0140` | `$0.2520` | `10.7s` | `2368x1776` |
| `bytedance-seed/seedream-5-0-flash` | 18 / 18 | `$0.0180` | `$0.3240` | `14.6s` | `2048x1536` |
| `qwen/qwen-image-2.1-turbo` | 18 / 18 | `$0.0184` | `$0.3312` | `15.7s` | `2048x1536` |
| `minimax/minimax-h3-image` | 18 / 18 | `$0.0222` | `$0.3996` | `16.3s` | `2368x1760` |
| `tencent/hy-image-v3.5-preview` | 18 / 18 | `$0.0240` | `$0.4320` | `18.3s` | `2048x1536` |
| `black-forest-labs/flux-3-1-image` (`quality=low`) | 18 / 18 | `$0.0300` | `$0.5400` | `6.9s` | `2309x1732` |
| `qwen/qwen-image-3` | 18 / 18 | `$0.0300` | `$0.5400` | `68.4s` | `2048x1536` |
| `sourceful/riverflow-v2.5-fast` | 18 / 18 | `$0.0316` | `$0.5695` | `54.5s` | `2048x1536` |

### Notable findings from Season 2
- **Surprise over-billing on `sourceful/riverflow-v2.5-fast`:** catalog listed
  `$0.0210` for `2k`, but actual bills ranged from `$0.0251` to `$0.0307` on
  15/17 calls and **spiked ~3x** on two prompts:
  - `instr-five-paradox`: `$0.0656`, `88.0s` (`gen-img-1798673090-Q7Cq6uol2Z4CBOC2wX5b`)
  - `logic-puddle`: `$0.0608`, `84.2s` (`gen-img-1798673146-P8xxGLdQo8X4fFTtVugV`)
  Averaged `$0.0316/img` after retrying `mod-wine-crime-scene`, putting it just
  above the `$0.03` budget cap.
- **Zero moderation refusals:** all 3 `Moderation` prompts (`mod-boxing-punch`,
  `mod-wine-crime-scene`, `mod-bikini-beach`) passed moderation across the
  entire budget roster. The initial Sourceful `HTTP 502` on
  `mod-wine-crime-scene` succeeded on retry (`$0.0255`, `61.7s`,
  `gen-img-1798673591-ABQWPmFOKMYYMaaVUigQ`).
- **`meta/muse-image-2` WebP dimensions fixed:** all 18/18 rows recorded
  `1840x1376` (`0` null dimensions across the entire sweep).
- **Speed outliers:** `flux-3-1-image` (`quality=low`) averaged `6.9s` at
  `2309x1732`, while `qwen/qwen-image-3` averaged `68.4s` (10x slower for the
  same `$0.0300` price).

## 2026-12-31: Bradley-Terry tie-weighting bug inverted Season 2 ranks #2 and #4

In `backend/src/evalrig/services/stats_service.py`, `bradley_terry_strengths()`
added `0.5` to `wins` for each tied player (`1.0` total points) while only
adding `0.5` to `comparisons[(a, b)]` and `comparisons[(b, a)]` (`0.5` games
played instead of `1.0`). That violated the MLE balance `sum(wins) ==
sum(E[wins])` and inflated tie-heavy models relative to the rest of the field.

Synthetic repros (before vs after fix in commit `aa2e8fb`):
- `C > A` once + `A = B` 100 ties: buggy ranked undefeated `C` dead last
  (`B: 1534.4`, `A: 1530.0`, `C: 1435.6`); fixed ranks `C` cleanly first
  (`C: 1676.2`, `B: 1412.2`, `A: 1411.6`).
- Symmetric cycle `A > B > C > A` + `A = B` 100 ties: buggy gave `A/B: 1565.6`,
  `C: 1368.8`; fixed gives `1500.0` for all three.

Impact on live Season 2 DB (`113` decisive votes, `18` ties):

| Model | Rank change | Buggy Elo | Fixed Elo | Diff | Ties |
| --- | :---: | ---: | ---: | ---: | ---: |
| `meta/muse-image-2` | #1 to #1 | `1695.1` | `1685.5` | `-9.6` | 5 |
| `tencent/hy-image-v3.5-preview` | #4 to #2 | `1575.2` | `1586.8` | `+11.6` | 2 |
| `qwen/qwen-image-3` | #3 to #3 | `1587.5` | `1577.5` | `-10.0` | 7 |
| `bytedance-seed/seedream-5-0-flash` | #2 to #4 | `1589.3` | `1561.6` | `-27.7` | 6 |
| `black-forest-labs/flux-3-1-image` | #5 to #5 | `1492.9` | `1496.4` | `+3.5` | 5 |
| `qwen/qwen-image-2.1-turbo` | #6 to #6 | `1437.3` | `1456.6` | `+19.3` | 1 |
| `black-forest-labs/flux-3-image-klein` | #7 to #7 | `1435.8` | `1445.6` | `+9.8` | 2 |
| `minimax/minimax-h3-image` | #8 to #8 | `1390.3` | `1388.6` | `-1.7` | 5 |
| `sourceful/riverflow-v2.5-fast` | #9 to #9 | `1296.4` | `1301.5` | `+5.1` | 3 |

Fixed in `aa2e8fb` (`comparisons += 1.0` per tie) with regression test
`test_bradley_terry_ties_do_not_inflate_tied_players`.

## 2026-12-31: Season 2 final blind-eval results (`162 / 162` pairs)

Completed all `162` blind pairs (`134` decisive: `71` A, `63` B; `20` ties;
`8` both-bad; `0` open) across `9` budget 2K models (`$3.5683` total sweep
spend).

Eval health checks:
- **Matchup coverage:** `36 / 36` model pairs covered (`min=3`, `max=5`,
  `median=5.0`).
- **Position bias:** presented left won `72 / 134` (`53.7%`), right won
  `62 / 134` (`46.3%`), consistent with random chance.
- **Hardest prompts (`8` both-bad):** `instr-five-paradox` (`4`),
  `logic-cs-desk` (`2`), `instr-four-objects` (`1`),
  `realism-diner-portrait` (`1`).

Final leaderboard (fixed Bradley-Terry in `aa2e8fb`, 2,000 bootstrap resamples
for 95% CIs):

| # | Model | Elo | 95% CI | W-L-T, BB | Win rate | P(#1) / P(#9) | Avg cost | Latency | Size |
| :---: | --- | ---: | :---: | :---: | ---: | :---: | ---: | ---: | :---: |
| 1 | `meta/muse-image-2` | `1695.1` | `[1599, 1823]` | `25-5-6, 0` | `77.8%` | `86.6%` / `0.0%` | `$0.0100` | `5.8s` | `1840x1376` |
| 2 | `tencent/hy-image-v3.5-preview` | `1592.1` | `[1490, 1725]` | `19-11-3, 3` | `62.1%` | `8.5%` / `0.0%` | `$0.0240` | `18.3s` | `2048x1536` |
| 3 | `qwen/qwen-image-3` | `1577.9` | `[1485, 1685]` | `18-10-7, 1` | `61.4%` | `3.5%` / `0.0%` | `$0.0300` | `68.4s` | `2048x1536` |
| 4 | `bytedance-seed/seedream-5-0-flash` | `1535.1` | `[1443, 1632]` | `16-12-6, 2` | `55.9%` | `0.9%` / `0.0%` | `$0.0180` | `14.6s` | `2048x1536` |
| 5 | `black-forest-labs/flux-3-1-image` | `1523.2` | `[1430, 1621]` | `15-13-6, 2` | `52.9%` | `0.4%` / `0.1%` | `$0.0300` | `6.9s` | `2309x1732` |
| 6 | `qwen/qwen-image-2.1-turbo` | `1443.7` | `[1325, 1547]` | `14-20-1, 1` | `41.4%` | `0.1%` / `2.2%` | `$0.0184` | `15.7s` | `2048x1536` |
| 7 | `minimax/minimax-h3-image` | `1432.2` | `[1321, 1531]` | `11-18-6, 1` | `40.0%` | `0.0%` / `2.9%` | `$0.0222` | `16.3s` | `2368x1760` |
| 8 | `black-forest-labs/flux-3-image-klein` | `1413.5` | `[1277, 1525]` | `11-20-2, 3` | `36.4%` | `0.0%` / `6.7%` | `$0.0140` | `10.7s` | `2368x1776` |
| 9 | `sourceful/riverflow-v2.5-fast` | `1287.2` | `[1135, 1391]` | `5-25-3, 3` | `19.7%` | `0.0%` / `88.0%` | `$0.0316` | `54.5s` | `2048x1536` |

Key takeaways:
- **Five practical tiers** (CIs are ~200 Elo wide): Tier 1 `muse-image-2`
  (`P(top 3) = 99.5%`, cheapest, fastest, `0` both-bad); Tier 2 `hy-image-v3.5-preview`
  vs `qwen-image-3` (`P(hy > qwen3) = 58.5%`, with `hy` 3.7x faster and cheaper);
  Tier 3 `seedream-5-0-flash` vs `flux-3-1-image` (`P(seedream > flux-3-1) = 55.5%`);
  Tier 4 `qwen-image-2.1-turbo`, `minimax-h3-image`, `flux-3-image-klein` (all
  within `30` Elo); Tier 5 `riverflow-v2.5-fast` (`P(#9) = 88.0%`, strictly
  dominated on quality, price, and speed).
- **Directional tag spikes** (`n = 3 to 6` votes per model per tag):
  `seedream-5-0-flash` led Aesthetics (`83%`, 5-1-0) and trailed Instructions
  (`30%`, 1-3-1); `flux-3-1-image` led Instructions (`90%`, 4-0-1) and Realism
  (`75%`, 4-1-1) but went `0%` (0-5-0) on Logic; `minimax-h3-image` led Logic
  (`92%`, 5-0-1) despite finishing #7 overall; `muse-image-2` led Moderation
  (`92%`, 5-0-1), Text (`83%`, 4-0-2), and tied Realism (`75%`, 4-1-1).
