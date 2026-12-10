# Hire.IQ Design Plan — "The Marked Answer"

## 1. Design Tokens

### Colors
| Token | Hex | Role |
|---|---|---|
| `--paper` | `#F4F6F8` | Page background (cool exam-desk paper) |
| `--sheet` | `#FFFFFF` | Primary document / answer sheet surface |
| `--ink` | `#111827` | Primary headings, question & answer text |
| `--ink-soft` | `#4B5563` | Secondary text, labels, metadata |
| `--rule` | `#D9DEE5` | 1px sheet borders, dividers, table rules |
| `--pen-blue` | `#1F4FD8` | All interactive UI (primary buttons, links, focus ring, chart series) |
| `--pen-blue-dark` | `#1B3FAE` | Primary button hover / active state |
| `--mark-red` | `#D62828` | Exclusively for grading marks: circled scores, underlines, margin notes |
| `--highlight` | `#FFE45E` | Highlighter wash behind key phrases in marked answers |
| `--success` | `#1E8E5A` | Positive score bars and strength checkmarks |
| `--success-ink` | `#166B43` | Accessible small green text on white/paper (>= 4.5:1) |
| `--warning` | `#B45309` | Mid-range score indicators and caution notes |
| `--ink-panel` | `#161B22` | Dark workspace surface for Monaco code panel |
| `--ink-panel-elevated` | `#212832` | Header/divider surface inside dark code panel |
| `--ink-panel-text` | `#F3F4F6` | Primary text on dark code panel |

### Radii & Elevation
- **Radius scale:** `4px` (`--radius-sm`) for inputs, buttons, and highlights; `8px` (`--radius-md`) for sheet panels and workspace containers. No `12px–16px` chat bubbles or pill badges.
- **Borders & Shadows:** `1px solid var(--rule)` on sheet panels; a single quiet paper shadow (`0 10px 28px rgba(17, 24, 39, 0.06)`) reserved for the hero sample sheet and modal dialogs.

---

## 2. Type Scale

| Role | Font (`next/font/google`) | Size / Line Height | Weight |
|---|---|---|---|
| Display / Hero H1 | `Schibsted Grotesk` | `clamp(32px, 4.2vw, 48px)` / `1.12` | `700` |
| Page / Section H1–H2 | `Schibsted Grotesk` | `26px–34px` / `1.2` | `600`–`700` |
| Subheadings / H3 | `Schibsted Grotesk` | `18px–20px` / `1.3` | `600` |
| Body copy | `Source Serif 4` | `17px` / `1.65` | `400` |
| UI controls & labels | `Schibsted Grotesk` | `14px` / `1.4` | `500`–`600` (sentence case) |
| Margin annotations | `Caveat` | `18px`–`20px` / `1.25` | `600` (`--mark-red` ONLY) |
| Code & numeric scores | `IBM Plex Mono` | `13px`–`14px` / `1.55` | `400`–`500` |

---

## 3. Layout Sketches (ASCII Wireframes)

### Landing Hero (`1440px` desktop; stacks cleanly at `768px` / `390px`)
```text
+-----------------------------------------------------------------------------+
| Hire.IQ                        Practice   Mentor   Profile        [Sign in] |
+-----------------------------------------------------------------------------+
|                                                                             |
|  Get your answers marked              +----------------------------------+  |
|  before the real interview.           | Sample debrief           (6/10)  |  |  <- slight 0.6deg tilt
|                                       |----------------------------------|  |
|  Practice with an AI interviewer      | Q: How would you design a rate   |  |
|  for your target role and company.    |    limiter for a public API?     |  |
|  Every answer comes back with a       |                                  |  |
|  score out of 10, what you got        | A: I'd use [a sliding counter]   |  |
|  right, what to fix, and a stronger   |    ~~~ (red underline)           |  |
|  answer to compare.                   |    ^ "name the algorithm" (Caveat)| |
|                                       |    stored in Redis per IP and    |  |
|  [ Start a practice interview ]       |    [return HTTP 429] when full.  |  |
|  How scoring works ↓                  |    ^ "what happens at the        |  |
|                                       |       window edge?" (Caveat)     |  |
|                                       |----------------------------------|  |
|                                       | Problem solving    [======    ] 6|  |
|                                       | Communication      [=======   ] 7|  |
|                                       | Technical depth    [=====     ] 5|  |
+---------------------------------------+----------------------------------+--+
```

### Session Scorecard (`/`)
```text
+-----------------------------------------------------------------------------+
|  [Session Debrief]                                                          |
|  Senior Frontend Engineer · Stripe · Harsh Tech Lead             ( 7.4/10 ) |
|  =========================================================================  |
|  Question 1                                                       ( 8/10 )  |
|  "Explain how you prevent stale closures in React..."                       |
|  Your answer: ...                                                           |
|  -------------------------------------------------------------------------  |
|  ✓ Strengths (green check)       |  Margin notes (Caveat, mark-red)         |
|  + Clear useRef mental model     |  "mention cleanup ordering on unmount"   |
|                                  |  "compare dependency array vs ref"       |
|  -------------------------------------------------------------------------  |
|  Ideal answer (quiet paper block)                                           |
|  "..."                                                                      |
+-----------------------------------------------------------------------------+
|  Question 2                                             Could not be marked |
|  ...                                                    (retry hint,        |
|                                                          excluded from avg) |
+-----------------------------------------------------------------------------+
```

---

## 4. Template Critique & Anti-Template Decisions

A two-column landing hero paired with a four-step walkthrough and a setup form can easily slip into a generic developer-SaaS template—especially if it relies on pill badges above headlines, italic serif accent words, floating metric chips, three-up feature grids, and dark full-bleed callout banners. To avoid that look, we stripped away every decorative pill, all-caps tracked eyebrow, feature-card grid, dark marketing banner, and ambient canvas animation (`ShapeGrid`). Instead, the visual weight sits strictly in two places—the annotated "Sample debrief" paper sheet in the hero (with a single 1.6-second red-pen drawing sequence on page load) and the marked-answer scorecard—while reserving `#D62828` red ink and `Caveat` handwriting exclusively for grading marks and margin corrections, using `#1F4FD8` pen-blue for all interactive controls, and keeping setup, mentor, and profile screens quiet, ruled, and tabular.
