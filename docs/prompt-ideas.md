# Prompt Ideas & Eval Directions

Running backlog of prompt concepts, capability probes, and themes to consider
for future versions of the Image Rank prompt bank. Keep entries focused on
**what capability is being tested** and **what makes a failure easy to spot**
during blind rating.

## Ideas

### 1. Reflections and mirrors (physics and spatial consistency)

- **Target tag:** `Stress`
- **What it tests:** Optical physics, geometry consistency, left/right inversion,
  and whether the model tracks occluded or out-of-frame details coherently.
- **Why it works for blind eval:** Models frequently hallucinate mismatched
  poses, wrong viewing angles, duplicated faces, or non-reversed text in mirrors
  and puddles. Failures are immediately obvious side by side without needing
  domain expertise.
- **Possible angles:**
  - Person standing at an angle to a bathroom or dressing-room mirror holding an
    asymmetric object (watch, mug, or printed card) so both the direct view and
    the reflected view must agree.
  - Wet city street or rain puddle reflecting a lit storefront sign (reversed
    horizontally and vertically, distorted by ripples).
  - Chrome or brushed-metal appliance / curved glass table reflecting an overhead
    light source and surrounding room objects accurately.

### 2. High-entropy / nonsense strings (literal character fidelity)

- **Target tag:** `Text`
- **What it tests:** Pure character-level obedience (mixed letters, digits, and
  symbols) without letting the model lean on English language priors to
  autocomplete familiar words.
- **Why it works for blind eval:** Models often try to "correct" arbitrary
  strings into real words or drop punctuation like `.` and `@`. Errors are
  objective and fast to spot side by side.
- **Calibration note:** Keep strings around 8 to 12 characters so top models
  can actually pass while weaker models fail cleanly (too long risks mostly
  `Both bad` votes and little Elo separation).
- **Possible angles:**
  - Brushed-aluminum hardware serial plate or security badge reading
    `SN: Q7X-492.8@K`.
  - Minimalist printed card or shipping label with a high-entropy code like
    `fja.324f@9x` or `v3.zk9q@402`.
