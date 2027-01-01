---
name: Image Rank
description: Blind ranking with zero ceremony: two images, one gesture, next.
colors:
  brand-50: "#f0fdfa"
  brand-100: "#ccfbf1"
  brand-200: "#99f6e4"
  brand-300: "#5eead4"
  brand-400: "#2dd4bf"
  brand-500: "#14b8a6"
  brand-600: "#0d9488"
  brand-700: "#0f766e"
  brand-800: "#115e59"
  brand-900: "#134e4a"
  brand-950: "#042f2e"
  primary-solid: "#0f766e"
  selection-text: "#04211d"
  logo-frame-outline: "#7C8B85"
  logo-bars: "#FFFFFF"
typography:
  heading:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: "1.875rem"
  wordmark:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.375
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: "1.5rem"
  body-sm:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: "1.25rem"
  label:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.75rem"
    lineHeight: "1rem"
    letterSpacing: "0.025em"
  mono:
    fontFamily: "\"JetBrains Mono\", ui-monospace, monospace"
    fontSize: "0.75rem"
    lineHeight: "1rem"
rounded:
  sm: "0.25rem"
  md: "0.375rem"
  lg: "0.5rem"
  full: "9999px"
spacing:
  "1": "0.25rem"
  "2": "0.5rem"
  "3": "0.75rem"
  "4": "1rem"
  "5": "1.25rem"
  "6": "1.5rem"
  "10": "2.5rem"
components:
  button-primary:
    backgroundColor: "{colors.primary-solid}"
    textColor: "{colors.logo-bars}"
    rounded: "{rounded.sm}"
  button-vote-primary:
    backgroundColor: "{colors.primary-solid}"
    textColor: "{colors.logo-bars}"
    rounded: "{rounded.sm}"
    height: "48px"
  progress-quality-range:
    backgroundColor: "{colors.brand-600}"
  pair-image:
    rounded: "{rounded.md}"
    width: "100%"
    height: "420px"
  logo-mark:
    width: "30px"
    height: "30px"
---

# Design System: Image Rank

## Overview

**Creative North Star: "The Blind Pair"**

Image Rank is a one-rater operating surface, not a reporting dashboard. The rater lands on Blind Eval, reads one prompt, and settles a pair in a single gesture: click **Prefer A**, **Prefer B**, **Tie**, or **Both bad**, or press `A` / `B` / `T` / `X`, sees both model identities revealed, and advances. The queue refills itself and the Leaderboard answers "which model" at a glance, with cost and latency next to quality. The first viewport is a slim sidebar (brand, tagline, five nav items: Blind
eval, Roster, Prompts, Leaderboard, Generate, plus backend status) beside a
compact title row with pair progress, the prompt line, two large contain-fit
images mirrored side by side, and the vote bar directly beneath the images as
the visual centre of gravity.

The world is the category standard executed impeccably: a neutral canvas shell in dark by default, hairline borders, no nested cards, Inter with tabular numerals, and one accent reserved for action and selection. State colours appear only where they mean something. It refuses the decorated eval dashboard of stat cards and widgets. Eval batches still arrive through the backend runs API and pair automatically, while the **Generate** view (`#/generate`) is a separate ad-hoc testing surface whose images stay outside blind eval and expire after 7 days.

Provenance for this build: the direction roll (seed `803b16798024fc45`) assigned Club Ladder; the user chose the challenger **canon** (category standard) instead, with split-flap competitive and ticket wallet left in the re-roll pool. Declined challengers Japanese density, Crouwel, centre-rail, and Labanotation each left a recorded raise that the built world honours: visible ruled-grid alignment, strict bilateral pair symmetry, hairline structure over nested cards, and one centre axis for actions. The canon sketch at `.impeccable/mocks/decision/canon.html` is a decision artefact, not a token source: every value below comes from the shipped code. The finish review disposition was "ship" after two fix rounds, the detector ran clean, and captures live in `.impeccable/review/`.

**Key Characteristics:**

- Zero ceremony: open the app, two images, one gesture, next.
- Pair first, chrome last: the prompt, the two images, and the vote bar carry the viewport.
- Identities stay hidden until a vote; provenance then appears on both sides at once.
- One teal accent (brand) for action and selection; orange only for cost/provisional data; green, blue, and red keep their status meanings.
- Flat hairline structure: tonal layering and 1px borders, no nested cards and no shadows.
- Every number earns its column: tabular numerals, `$`/img to three decimals, latency to one.

## Colors

> Note (2026-12-31): the shipped UI has migrated from Chakra v3 / teal to
> Mantine 9 / Royal Indigo (`primaryColor: 'indigo'`, cool-slate neutrals).
> `frontend/src/theme.ts` and `AGENTS.md` are authoritative for current palette
> tokens; this document preserves the original layout, typography, and
> flat-surface principles.

One accent, neutral semantics, colour only where it means something. The custom brand ramp and the two semantic tokens below are defined in `frontend/src/theme.ts`; the neutral semantic tokens (`bg.canvas`, `bg.subtle`, `bg.panel`, `fg`, `fg.muted`, `border.subtle`) are Chakra v3 defaults loaded via `createSystem(defaultConfig, config)` in theme.ts and are not overridden locally (dark resolution: `bg.canvas` black `#09090B`, `bg.subtle`/`bg.panel` gray.950 `#111111`, `fg` gray.50, `fg.muted` gray.400 `#a1a1aa`, `border.subtle` gray.950). The app defaults to dark (`defaultTheme="dark"` in `main.tsx`, wrapped by `frontend/src/components/ui/provider.tsx`); light mode is fully supported through the same semantic tokens.

### Primary

- **Brand 500** ({colors.brand-500}): text-selection background (`::selection` in theme.ts globalCss, with text {colors.selection-text}).
- **Brand 600** ({colors.brand-600}): quality-bar range in light mode; also the exact fill of the logo's front frame (`#0D9488` in `logo.svg`).
- **Brand 400** ({colors.brand-400}): quality-bar range in dark mode, and the 3px outline marking the picked image in a pair.
- **Brand 700 as primarySolid** ({colors.primary-solid}): the solid primary surface in **both** modes (the `primarySolid` semantic token in theme.ts. White text on it passes WCAG AA in both modes.
- **Brand 900** ({colors.brand-900}): scrollbar thumb (theme.ts globalCss).

### Neutral

- **Canvas** (`bg.canvas`): app and sidebar ground.
- **Subtle surface** (`bg.subtle`): active nav item, pair-image placeholder ground, vote-recorded note, highlighted and hovered leaderboard rows.
- **Panel** (`bg.panel`): card ground (Chakra card default `outline` variant).
- **Foreground / muted foreground** (`fg` / `fg.muted`): text; muted carries descriptions, counts, hairline-adjacent metadata, and secondary data lines.
- **Hairline** (`border.subtle`, 1px): sidebar edge, card and image borders, the leaderboard's top rule, the vote-recorded note.

### State (not palette accents)

Green means online/healthy (`green.500` backend dot and badge), yellow means checking (`yellow.500`), gray means offline (`gray.500`), red is the destructive vote and error family (Both bad, Undo, danger text), and blue stays reserved as a status hue. Orange is the one documented exception to the teal reservation: it carries data/state only (the price-per-image bars in Quality vs cost and the `provisional` badge on leaderboard rows under 50 rated pairs.) Orange never marks an action.

### Named Rules

**The Teal Reservation Rule.** Teal (the brand palette and `primarySolid`) is reserved for action and selection (the selected vote, Next, primary buttons, the pick outline, the `Top rated` badge, and the quality range.) Orange is the documented exception for data/state (cost bars, provisional badges); green/blue/red status semantics are preserved and never borrowed for branding.

**The Solid Contrast Rule.** `primarySolid` is brand.700 in both modes (`{ base: '{colors.brand.700}', _dark: '{colors.brand.700}' }` in theme.ts) because white text on brand.600 measures 3.7:1 and fails, while brand.700 passes WCAG AA in both modes. Solid text surfaces never use brand.600.

**The Progress Range Rule.** Quality progress ranges carry explicit colours: `bg={{ base: 'brand.600', _dark: 'brand.400' }}` on `Progress.Range` in `QualityCostCard.tsx`. The custom brand palette's `colorPalette.solid` rendered white in dark mode, so do not revert progress ranges to the palette token.

**The Both-Modes Status Text Rule.** `dangerText` resolves to red.600 in light and red.300 in dark (theme.ts semantic tokens), because status surfaces must pass contrast in both colour modes: a static dark background for status text broke in light mode, so status text never sits on a static dark ground.

## Typography

**Fonts:** Inter for heading and body (`Inter, system-ui, sans-serif`), JetBrains Mono for identifiers and provenance (`"JetBrains Mono", ui-monospace, monospace`); both declared as font tokens in theme.ts. Character: plain, direct, and unadorned, matching the UI copy voice; hierarchy comes from size, weight, and muted colour, never from display faces.

### Hierarchy

- **Heading** (Inter, 600, 1.25rem/1.875rem): page titles only: `Heading size="xl"` in all three views. Titles receive focus on pair change with the outline suppressed programmatically (`_focus={{ outline: 'none' }}`, tabIndex -1).
- **Wordmark** (Inter, 600, 1rem, -0.025em tracking, short line-height): the sidebar brand line, with the 11px muted tagline beneath it.
- **Body** (Inter, 400, 1rem/1.5rem): default text, model names (medium weight), and the italic prompt line in the eval card.
- **Body-sm** (Inter, 400, 0.875rem/1.25rem): descriptions and secondary copy, usually in `fg.muted`; also the muted explainer under the vote bar at xs.
- **Label** (Inter, 0.75rem, 0.025em tracking, uppercase): leaderboard column headers, set in `fg.muted`.
- **Mono** (JetBrains Mono, 0.75rem/1rem): model slugs, provider, dimensions, run id, and cost in post-vote provenance lines and the leaderboard's secondary line; prompt ids in the Prompts list.

**The Tabular Number Rule.** Numeric columns, cells, badges, and figures set `fontVariantNumeric="tabular-nums"` (leaderboard `#`, Elo, Win %, Pairs, $/img, and Latency cells; Quality-vs-cost figures; the Chakra badge recipe applies it by default). Formatting is centralised in `utils/format.ts`: latency is one decimal via `formatLatency` (`42s`, `1.5s`), per-image cost is three decimals via `formatPerImage` (`$0.042`), and standard money is two decimals via `formatMoney`. Missing values render `–`, never zero.

## Layout

The shell is a horizontal flex (`App.tsx`): the sticky sidebar (`ShellSidebar.tsx`, `position="sticky"`, `top=0`, `height="100dvh"`, `borderRightWidth="1px"` in `border.subtle` on `bg.canvas`) beside a main column padded 1rem at base and 1.5rem at md, with content capped at 1200px and centred. The sidebar is 64px at base (icon-only, labels hidden, brand text hidden) and 224px at md; padding steps from 0.5rem to 0.75rem, vertical rhythm is `py={4}` and `gap={6}`. Views are `Stack gap={6}` blocks ending in a muted xs footer note pushed to the bottom (`mt="auto"`, `pt={10}`).

Blind Eval stacks: heading and one muted description line (with `Kbd` hints), then a single card whose header carries the pair count (`Pair n of m · k decided`, sm muted), an `xs` brand progress bar, and the italic prompt. The card body holds one keyed stack (`key={pair.id}`, `animation="pairIn"`, gap 1.25rem): the image grid (`1fr` at base, `1fr 1fr` at md, gap 1rem), the vote controls directly beneath, the vote-recorded note once a vote exists, and a muted xs explainer. Prompts is a header row with the primary action at the end, then one card listing rows (label, mono id badge, brand version badge, muted prompt text clamped to two lines at md, outline Edit button). Leaderboard is a title and definition paragraph, a search input (full width at base, 260px at md), then the table under a 1px top rule (no card wrapper) with the Quality-vs-cost card below it. Breakpoints are the Chakra defaults carried by `defaultConfig` (sm 480px, md 768px, lg 1024px, xl 1280px, 2xl 1536px); shipped views use the base and md tiers.

**The Equal Pair Rule.** Pair images are fixed equal boxes at md and up: `width="100%"`, `height="420px"`, `objectFit="contain"`, on `bg.subtle` with a 1px `border.subtle` border and md radius, mirrored side by side in a two-column grid; at base the height is `auto` (natural height). A single shared `revealed` flag (`pair.a.model !== ''`) shows provenance on **both** sides after any vote, never just the winner; the picked side alone gets the outline.

**The Mobile Column Rule.** At base the leaderboard hides the Elo, Pairs, $/img, and Latency columns **and** the Win % column (`display={{ base: 'none', md: 'table-cell' }}`); Win % is instead rendered in the model cell's secondary mono line at base, beside slug and provider. The rank, Model, and Details/Less action columns are retained at every width.

## Elevation & Depth

Flat. There are no shadow tokens in theme.ts and no app component casts a shadow; separation is tonal layering (`bg.canvas` ground, `bg.panel` cards, `bg.subtle` inset/state surfaces) over 1px `border.subtle` hairlines. Cards use the Chakra default `outline` variant (panel ground, 1px border, md radius, 1.5rem padding) with no variant or shadow overrides in app code.

**Shadow Vocabulary:** none. No `box-shadow` values exist in the app theme or views. Declared absence is the token: if a surface needs emphasis, it earns a tonal step or a hairline, not a shadow.

**The Flat Hairline Rule.** Structure comes from ruled hairlines and tonal steps, never from elevation or nested cards. A region that looks like a card inside a card is a layout error in this world.

## Shapes

Corner strategy is restrained and uniform: buttons and badges take the small radius (Chakra `l2`, 0.25rem, the `sm` token), cards and pair images take `md` (0.375rem), the zoomed pair image takes `lg` (0.5rem), and pills/dots take `full`. These radii are Chakra defaults from `defaultConfig`; theme.ts overrides no radius token. Structural borders are 1px `border.subtle` everywhere: sidebar edge, card outline, pair-image frame, vote note, leaderboard top rule. The picked image is marked with an **outline**, not a border, so selection never shifts layout.

**The Pick Outline Rule.** The user's pick carries `outline: 3px solid` in brand.400 (`outlineColor="brand.400"` on the pair image); the unpicked side carries none. Outline marks only the pick: provenance text, by contrast, appears on both sides.

The logo geometry is part of the shape language: two overlapping rounded frames (`rx=6` on a 64-unit viewBox), the rear frame stroked only, the front frame solid with three ascending bars (`rx=1.5`).

## Components

### Brand mark and sidebar navigation

Quiet and narrow. The mark sits at 30px (`boxSize="30px"`) in the sidebar header: two overlapping frames meaning a blind pair. The rear frame is an outline only (stroke {colors.logo-frame-outline}, width 5, no fill) and the front frame is solid brand.600 (`#0D9488`) holding three white ascending bars (ranking). Beneath/right of it, the wordmark and the 11px muted tagline ("Personal, minimalist eval of the best image models") show at md and collapse away at base. Nav items are ghost `sm` buttons: active is `bg.subtle` ground, `fg` colour, semibold, with `aria-current="page"`; inactive is muted and normal weight; hover lifts to `bg.subtle`/`fg` in both states. Labels hide at base leaving centred icons with `aria-label`s. The sidebar foot carries the backend status (10px dot (green.500 online, yellow.500 checking, gray.500 offline) plus a subtle green/gray badge at md or a 9px muted word at base, an assistive live region, and a retry icon button when offline) and the colour-mode toggle.

Logo provenance: the shared artwork lives in `frontend/public/logo.svg` (with a `<title>Image Rank</title>` for accessibility) and is mirrored in `frontend/public/favicon.svg` (same artwork, no `<title>`); `index.html` references `/favicon.svg`. Regenerate the favicon from `logo.svg` whenever the mark changes; never fork the drawing.

### Primary button

The one loud surface, used sparingly: `bg="primarySolid"` (brand.700 in both modes) with white text and `colorPalette="brand"`, small radius from the Chakra button recipe, focus-visible ring from the recipe. It carries the main forward action: Add prompt, Save changes in the prompt dialog, Next pair, and the completion screen's restart. Never decorative, never for navigation.

### Vote controls

The signature component and the visual centre of gravity, directly beneath the images. **Prefer A** / **Prefer B** are large (`size="lg"`, height 48px) and share the row at md, stacking full-width at base; unpressed they are brand `outline`, pressed they become solid `primarySolid` with white text and `aria-pressed`, each labelled with its `Kbd` hint. The secondary row carries Tie (brand outline → solid when pressed), Both bad (red outline → solid when pressed; red is the destructive vote, not a brand action), Skip (ghost), Undo vote (ghost, red, once voted), and Next pair (primary solid, `lg`, flex-grown, appears after a vote and receives focus; disabled on the last pair). Back is a ghost button disabled at index 0. Keyboard equivalents `A`/`B`/`T`/`X`/`S`, arrows, and Enter mirror every button.

### Pair image card

Mirrored bilateral pair: contain-fit image in the fixed frame described in Layout, `cursor="zoom-in"`, click-to-zoom opening the native-resolution dialog (`PairZoomDialog`, image at `lg` radius, content capped at 1100px at md). Under each image: an `Image A`/`Image B` label (sm, medium) and a ghost `xs` Zoom button. After any vote, both cards reveal a mono xs provenance line: model slug, provider, dimensions (resolution), run id, and per-image cost; while only the pick carries the brand.400 outline.

### Progress bars

Three jobs, three treatments. Eval progress in the card header is `xs` with `colorPalette="brand"`. The Quality-vs-cost quality bar is `sm` with the explicit range colours of the Progress Range Rule (brand.600 light / brand.400 dark), scaled honestly on an anchored 1200–1800 Elo axis. The price bar beside it is `sm` orange, relative to the dearest of the top five, with the card copy stating "Shorter orange is cheaper."

### Badges

Small (`sm` recipe default, tabular numerals built in), carrying state, never decoration: `Top rated` (brand) on the first row when sorted by Win %; `provisional` (orange subtle) below 50 rated pairs; prompt version `v{n}` (brand subtle) and prompt id (gray subtle, mono) in Prompts; session vote counts (brand subtle) on completion; backend status (green/gray subtle) in the sidebar.

### Leaderboard table

Ruled, not carded. Uppercase xs wide-tracked muted headers; sort is a ghost `xs` semibold button per sortable column with a direction arrow and a full `aria-label`. The model cell pairs the name (medium) with its badges, over a muted mono secondary line (slug · provider, prefixed with Win % at base). Numeric cells right-align in tabular numerals; the first data row takes `bg.subtle` when sorted by Win %, and any row hover takes `bg.subtle`. Details expands an in-table row (colSpan 8) with provider, $/img, ~latency, W/L/T, and rated-image count in sm muted text. Below, Quality vs cost draws the top five by Elo as dual teal/orange bars with tabular figures and a 1200/1500/1800 axis.

### Pair change motion and global CSS

The only signature motion: `pairIn` keyframes (`opacity 0 → 1`, `translateY(6px) → 0`) declared in theme.ts and exposed as the animation token `pairIn 0.18s ease-out`, applied via `animation="pairIn"` on the keyed stack so each new pair settles in once; no other entrance choreography exists. Global CSS in theme.ts styles text selection (brand.500 ground, {colors.selection-text} text) and scrollbars (10px, transparent track, brand.900 thumb at full radius with a 3px transparent border clipped to padding-box).

### Empty and error states

Centred `EmptyState` (title plus muted description) with one outline brand `sm` recovery button (Reload pairs, Reload leaderboard, Reload prompts) or a single muted sentence while loading. Errors name the backend plainly; the dashboard-widget treatment is refused here too.

## Do's and Don'ts

### Do:

- **Do** reserve teal (brand palette, `primarySolid`, brand.400 outline) for action and selection, and keep orange for data/state only (cost bars and provisional badges.)
- **Do** build solid primary surfaces from `primarySolid` (brand.700, white text) in both modes; brand.600 at 3.7:1 with white text does not pass.
- **Do** give quality progress ranges explicit colours (brand.600 in light, brand.400 in dark) and leave `colorPalette.solid` out of progress ranges, where it rendered white in dark mode.
- **Do** set status text through mode-aware tokens such as `dangerText` (red.600 light / red.300 dark) so contrast holds in both modes with no static dark backgrounds.
- **Do** frame pairs as fixed 420px equal contain-fit boxes at md and up, natural height at base, with the vote bar directly beneath.
- **Do** reveal provenance on both sides after any vote via the shared `revealed` flag, and mark only the pick, with the 3px brand.400 outline.
- **Do** hide Elo, Pairs, $/img, Latency, and Win % at base; render Win % in the model cell's secondary line at base and always retain Details.
- **Do** format latency to one decimal (`formatLatency`), $/img to three decimals (`formatPerImage`), and set tabular numerals on every numeric column and figure.
- **Do** animate pair changes with the `pairIn` token (0.18s ease-out, opacity and 6px rise) applied on pair change, and keep the brand selection and scrollbar global CSS in theme.ts.
- **Do** draw the mark once in `logo.svg` (with `<title>`) and regenerate `favicon.svg` (no `<title>`) from it whenever the mark changes.
- **Do** separate regions with 1px `border.subtle` hairlines and tonal steps on `bg.canvas`/`bg.panel`/`bg.subtle`.

### Don't:

- **Don't** build a decorated eval dashboard of stat cards and nested cards: the flat hairline structure is the world.
- **Don't** use brand.600 as a solid background behind text, or white text on it; that pairing measures 3.7:1.
- **Don't** revert progress ranges to the `colorPalette.solid` palette token: it rendered white in dark mode for this custom palette.
- **Don't** place status text on a static dark background; it broke contrast in light mode.
- **Don't** reveal only the winning side's provenance, or outline both images: both sides reveal, only the pick is outlined.
- **Don't** let pair images crop or mismatch heights at md; equal contain-fit boxes are the comparison contract.
- **Don't** show the full numeric column set at base, and don't drop the Details action on small screens.
- **Don't** round $/img to two decimals or latency to whole milliseconds; sub-cent prices and one-decimal seconds are the recorded conventions.
- **Don't** fork the logo artwork into the favicon by hand: regenerate `favicon.svg` from `logo.svg`.
- **Don't** add shadows, display type, or a second accent; state colours (green/yellow/gray/red, orange for cost) appear only where they mean something.
