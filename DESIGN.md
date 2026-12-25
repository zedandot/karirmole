# DESIGN.md: KARIR MOLE

## Design Read

Reading this as: interactive 3D esports career simulation RPG for Indonesian Mobile Legends (MLBB) fans, in a sharp Indonesian Esports Broadcast TV (MPL / M-Series lower-third scoreboard) visual language, dial **ENERGY 2 / RHYTHM 3 / MOTION 2**.

## Dials

- **ENERGY 2 (Balanced, Sharp):** Confident sports-broadcast presence using condensed uppercase display numerals and high-contrast matte broadcast chyrons, without loud neon blasts or marketing hype.
- **RHYTHM 3 (Asymmetric Broadcast Split):** Each screen uses a purpose-built broadcast composition rather than uniform centered card grids:
  - **Title Screen:** Asymmetric lower-third slate anchored bottom-left over 70% unobstructed live 3D arena, paired with a bottom diorama channel switcher bar.
  - **Registrasi Roster:** Two-column asymmetric dossier (player entry fields left, background selection + live scouting card right).
  - **Gameplay HUD:** Full-width top broadcast scoreboard strip, slim ticker rail underneath, right-docked collapsible netizen chat rail, and bottom-left lower-third narrative command deck.
  - **Modals:** Distinct data layouts per content type (team roster index, ranked league standings table with playoff cutoff rule, career trophy timeline, structured settings rows).
- **MOTION 2 (Purposeful Broadcast Choreography):** Fast 140ms crisp lower-third transitions, stat delta highlight ticks, optional continuous 3D camera motion with an explicit Pause 3D control, and full motion suppression under `prefers-reduced-motion: reduce`.

## Palette (Max 2 Core Neutrals + 1 Brand Accent + Semantic Signals)

- **Core Surface Neutrals (Dark Broadcast Matte):**
  - `--bg-canvas: #0b0c10` (stage backdrop)
  - `--surface: #13151c` (96% matte broadcast slate; guarantees >= 10:1 text contrast regardless of bright 3D lights behind it)
  - `--surface-elevated: #1c1f29` (interactive controls and raised dialogs)
  - `--surface-inset: #0d0f14` (inputs, recessed stat tracks)
  - `--border-subtle: #2b3040` (structural hairline dividers)
  - `--border-strong: #464e64` (hover/active affordance)
  - `--ink-primary: #f4f1ea` (warm alabaster broadcast text, contrast 15.8:1 on `--surface`)
  - `--ink-secondary: #b8c0d0` (secondary metadata, contrast 9.3:1 on `--surface`)
- **Primary Brand Accent (1 Deliberate Accent):**
  - `--accent: #f0c438` (Trophy Gold, used sparingly for primary CTA, active focus, active selection, and championship moments; `#0b0c10` text on `--accent` gives 11.7:1 contrast).
- **Semantic Status Signals (Status Only, Never Decorative):**
  - `--signal-live: #e53945` (LIVE indicator, critical warnings, negative stat delta)
  - `--signal-ok: #22c55e` (verified positive delta, completion state)

## Typography

- **Display & Scoreboard Numerals:** `Barlow Condensed` (weight 600, 700, 800) with `font-variant-numeric: tabular-nums`.
- **Body & Narration:** `Plus Jakarta Sans` (weight 400, 500, 600, 700), built for high legibility in Indonesian prose.

## Spacing & Radius Scales

- **Spacing Scale (strict 4px / 0.25rem increments):** `4px`, `8px`, `12px`, `16px`, `20px`, `24px`, `32px`.
- **Radius Scale (sharp broadcast geometry):** `0px` (dividers/tables), `2px` (tags, keycaps, progress tracks), `4px` (buttons, inputs, panels).
- **Identity Motif:** 14px angled bottom-right broadcast chamfer (`clip-path`) applied to primary broadcast slates (Title slate, Story command deck, Ending dossier) and primary gold CTA buttons, paired with square numbered keycap prefixes (`1` to `9`).

## R-31 Design Decision Log (One-Line Reasons)

- **Why dark broadcast matte palette (`#13151c` + `#f4f1ea`)?** The 3D viewport depicts nighttime Indonesian warkop, indoor gaming houses, and dark esports arenas, so dark matte broadcast chyrons integrate naturally without blinding glare while keeping >= 9:1 WCAG AA contrast over bright 3D signage.
- **Why Trophy Gold (`#f0c438`) as the single accent?** Gold anchors Indonesian MLBB championship identity (MPL / M-Series trophy) and separates the primary action from neutral dark controls without AI blue-cyan/purple gradients.
- **Why zero glassmorphism (`backdrop-filter: none`)?** Solid 96% matte broadcast surfaces guarantee readable contrast over bright 3D textures (Warkop signage, XO Hall LED wall) and improve GPU performance alongside Three.js WebGL.
- **Why `Barlow Condensed` + `Plus Jakarta Sans`?** Condensed display headers and tabular numbers mirror live sports TV scoreboards, while Plus Jakarta Sans keeps long Indonesian career narratives crisp and natural to read.
- **Why asymmetric lower-third layout?** Leaving the center and upper-right canvas open showcases the live 3D diorama (Warkop, GH, XO Hall, Land of Dawn) as the focal point while keeping interactive controls comfortably reachable.
- **Why 4px spacing scale and sharp 2px/4px corners with chamfer motif?** Tight broadcast geometry eliminates puffy 18px AI card aesthetics and gives KARIR MOLE an unmistakable sports-broadcast identity.
- **Why minimal geometric SVG icons + monogram `KM` instead of emojis?** Purpose-built 16px geometric broadcast icons and a plain `KM` text monogram remove generic AI emoji noise while keeping controls scannable and accessible.
- **Why shadow only on modals?** Flat border-defined HUD slates sit flush on the broadcast layer, reserving drop shadow strictly for modal dialogs to establish clear modal elevation.
