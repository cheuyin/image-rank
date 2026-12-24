---
version: 1
slug: "frontend-src-views-blindevalview-tsx"
primary_target: "frontend/src/views/BlindEvalView.tsx"
related_targets: ["frontend/src/views/LeaderboardView.tsx","frontend/src/views/PromptsView.tsx","frontend/src/components/ShellSidebar.tsx","frontend/src/theme.ts"]
---

Scope: Image Rank web UI redesign (Blind Eval primary; Leaderboard, Prompts, shell inherit).
Mode: Operate. Audience: one rater, evening desk, dim room. Job: rank image models by blind pairwise votes, fast.
Proof: pairs always queued, votes persist, Bradley-Terry leaderboard with cost/latency.
Constraints: Chakra v3 conventions (ui snippets untouched), existing routes/hooks/data contracts, no generation UI. References: Linear, Raycast.

## Direction contract

- **THESIS:** Blind ranking with zero ceremony: open the app, two images, one gesture, next. Refuses the decorated eval dashboard of stat cards and widgets.
- **OWN-WORLD:** The category standard executed impeccably: near-black tinted shell, hairline borders, no nested cards, Inter with tabular numerals, one teal accent reserved for action and selection; state colors only where they mean something.
- **STORY:** The rater lands on Blind Eval, reads the prompt, votes in one gesture (click or A/B/T/X), sees identities revealed, advances; the queue refills itself and the leaderboard answers "which model" at a glance.
- **FIRST VIEWPORT:** Slim sidebar (brand, tagline, three nav items, backend status). Main: compact title row with pair progress, prompt line, two large contain-fit images mirrored side by side, vote bar directly beneath as the visual center of gravity.
- **FORM:** Category standard (canon) chosen from the direction roll; seed:803b16798024fc45. Raised by declined challengers: visible ruled-grid alignment (Crouwel), strict bilateral pair symmetry (Labanotation), hairline structure over nested cards (Japanese density), one centre axis for actions (centre-rail).
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
