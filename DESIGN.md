# Hire.IQ Design System — "The Marked Answer"

Hire.IQ is styled around the artifact it produces: a marked interview answer sheet. Background surfaces stay cool and paper-like, interactive UI uses pen-blue, and red ink + handwriting are reserved strictly for grading marks, circled scores, and margin corrections.

---

## 1. Color Tokens (`client/app/globals.css`)

| Token | Hex | Contrast & Usage |
|---|---|---|
| `--paper` | `#F4F6F8` | Page background canvas |
| `--sheet` | `#FFFFFF` | Primary document / answer sheet surface |
| `--ink` | `#111827` | Primary headings and body text (`17.7:1` on `--sheet`, `16.3:1` on `--paper`) |
| `--ink-soft` | `#4B5563` | Secondary text, labels, metadata (`7.5:1` on `--sheet`, `6.9:1` on `--paper`) |
| `--rule` | `#D9DEE5` | `1px` borders, dividers, table rules |
| `--pen-blue` | `#1F4FD8` | All interactive UI: primary buttons, links, active states, focus rings, chart series (`6.7:1` on `--sheet`, `6.1:1` on `--paper`, `6.7:1` white text on `--pen-blue`) |
| `--pen-blue-dark` | `#1B3FAE` | Primary button hover state |
| `--mark-red` | `#D62828` | Grading marks only: circled scores, SVG underlines, Caveat margin notes (`5.0:1` on `--sheet`, `4.65:1` on `--paper`) |
| `--highlight` | `#FFE45E` | Highlighter background behind key phrases (`--ink` text on `--highlight`) |
| `--success` | `#1E8E5A` | Positive score bars and strength checkmarks |
| `--success-ink` | `#166B43` | Accessible small green text on light surfaces (`6.6:1` on `--sheet`) |
| `--warning` | `#B45309` | Mid-range score indicators (`5.0:1` on `--sheet`) |
| `--ink-panel` | `#161B22` | Dark surface for Monaco code workspace (`#F3F4F6` primary text, `#9CA3AF` muted labels) |
| `--ink-panel-elevated` | `#212832` | Header and output bar surface inside code workspace |

---

## 2. Typography (`next/font/google` in `client/app/layout.js`)

| Role | Font | CSS Variable | Size / Line Height / Weight |
|---|---|---|---|
| Headings & UI labels | `Schibsted Grotesk` | `--font-heading` (`--font-sans`) | Display `clamp(32px, 4.4vw, 48px)` / `1.1`, H2 `26px`, UI `14px`–`15px` (`500`–`700`, sentence case) |
| Body copy | `Source Serif 4` | `--font-body` (`--font-serif`) | `17px` / `1.65` (`400`) |
| Margin annotations | `Caveat` | `--font-hand` (`--font-caveat`) | `18px`–`20px` / `1.25` (`600`) — used **only** for `--mark-red` margin notes |
| Code & scores | `IBM Plex Mono` | `--font-mono` (`--font-code`) | `12px`–`15px` (`400`–`700`) |

---

## 3. Radii, Components & Focus

- **Radius scale:** `4px` (`--radius-sm`) for buttons, inputs, and code/highlight blocks; `8px` (`--radius-md`) for `.sheet-panel` and workspace containers.
- **Core classes:**
  - `.sheet-panel` — white paper container (`1px solid var(--rule)`, `8px` radius)
  - `.sheet-panel-dark` — dark ink-toned container (`#161B22`) for the Monaco workspace
  - `.btn-primary` — `--pen-blue` fill, `#FFFFFF` text, `44px` minimum height, `4px` radius
  - `.btn-secondary` — `--sheet` fill, `1px solid var(--rule)`, `44px` minimum height, `4px` radius
  - `.input-field` & `.field-label` — `44px` minimum height, sentence-case labels bound to inputs via `htmlFor`/`id`
  - `.margin-note` & `.highlight-mark` — `Caveat` red margin notes and `#FFE45E` highlighter spans
- **Keyboard focus:** Global `:focus-visible` outline (`2px solid var(--pen-blue)`, `outline-offset: 2px`) on all interactive elements.
- **Clerk theme:** Configured via `ClerkProvider` `appearance.variables` (`colorPrimary: "#1F4FD8"`, `colorText: "#111827"`, `borderRadius: "4px"`, `Source Serif 4` body font).

---

## 4. Motion Rules

- **Single orchestrated moment:** On landing hero load, the sample debrief's red inline SVG underlines, `Caveat` margin notes, and hand-drawn score circle draw in sequence over `1.6s`.
- **Everywhere else:** No scroll-reveal animations, entrance slides, floating badges, or ambient canvas backgrounds.
- **Reduced motion:** `@media (prefers-reduced-motion: reduce)` disables all transitions/animations and renders the hero marks in their final state immediately.

---

## 5. Do's and Don'ts

### Do
- Keep `--mark-red` and `Caveat` strictly on grading marks, circled scores, and margin corrections.
- Keep `--pen-blue` strictly on interactive controls, links, focus outlines, and chart series.
- Spend visual boldness only on the landing hero's sample debrief and the post-session scorecard; keep setup, mentor, and profile tables quiet and ruled.
- Maintain `>= 44px` touch targets, `>= 4.5:1` text contrast, `aria-live="polite"` for streamed questions, and single-column stacking below `640px` with zero horizontal overflow at `360px`.

### Don't
- Do not add all-caps tracked eyebrow labels, decorative pill tags, italic accent words in headlines, or multi-corner rounded chat bubbles.
- Do not add unrequested feature-card grids or dark marketing callout banners.
- Do not mix marketing claims or metrics that are not backed by the implementation.
