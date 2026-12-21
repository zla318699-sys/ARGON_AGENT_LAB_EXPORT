# Design system: Aurora Glass in code

This file and `web/src/ds/tokens.css` stand in for ADE and Figma (decision D-012: the Figma connection is refused by the network proxy).
The palette is approved by Zain. The visual design built from it is a proposal only (D-013, OPEN): see `docs/design/DESIGN-DIRECTION.md`.

Where things live:

| What | File |
| --- | --- |
| Colour, motion and glass tokens, both themes | `web/src/ds/tokens.css` |
| Type scale, radii, Tailwind theme, the `glass` material, base styles | `web/src/styles.css` |
| Font faces (IBM Plex Sans Arabic, 400 to 700, Arabic and Latin subsets) | `web/src/ds/fonts.css` |
| Components | `web/src/ds/*.tsx` (exported from `web/src/ds/index.ts`) |
| Brand drawings: the mark and the review ladder | `web/src/ds/art/` |
| Contrast measurements | `web/src/ds/contrast.test.ts` |

Tokens are defined once (spec 9.3). Tailwind's own palette and fonts are removed (`--color-*: initial`), so a class like `bg-blue-500` produces nothing: only Aurora Glass colours exist.

## Colour

Semantic tokens. Components never hard-code a colour.

| Token | Dark (default) | Light | Use |
| --- | --- | --- | --- |
| `canvas` | `#0B1026` Midnight | `#F5F7FF` Cloud | Page background |
| `ink` | `#F5F7FF` | `#0B1026` | Text |
| `ink-muted` | `#B8C3D9` | `#475069` | Secondary text, hints |
| `glass`, `glass-strong` | white 6 % and 10 % | white 62 % and 82 % | Surfaces and bars |
| `glass-border`, `glass-highlight` | silver 16 %, white 14 % | midnight 10 %, white 90 % | Edge and 1 px top highlight of glass |
| `glass-solid` | `#23283C` | `#FFFFFF` | Opaque fallback when `backdrop-filter` is missing |
| `control-border` | silver 42 % | midnight 50 % | Input and switch boundaries (3:1, D-023) |
| `accent` | `#38D9CE` Aurora | `#4F46E5` Indigo Strong | The one primary action, current page, focus |
| `accent-ink` | `#0B1026` | `#FFFFFF` | Text on the accent fill |
| `accent-soft` | Aurora 14 % | Indigo 12 % | Selected state, current page, text selection |
| `secondary` | `#A78BFA` Lavender | `#0F766E` Aurora Deep | Supporting icons (institute, session ended) and the focus share of the day timeline |
| `danger`, `success`, `warning`, `info` (+ `-soft`) | rose, mint, amber, Ice Blue | red, green, orange, blue | Status, always with an icon and text |
| `glow-1..3` | Indigo, Aurora, Lavender | Ice Blue, Aurora, Lavender | Background light only |

Rules:

- **60-30-10 (spec 9.4).** Canvas and glass make up most of the screen, ink the next share, and the accent about a tenth.
- **One primary action per screen gets the solid accent fill.** Selected states (a segment, the current page in the sidebar) use `accent-soft`, a 1 px `accent` ring and medium weight instead. `web/e2e/layout.spec.ts` enforces this on the settings screen: the only solid-accent control visible there is «احفظ الإعدادات».
- **Glow only in the background.** `.aurora-backdrop` is a fixed layer of static radial gradients behind everything. It never sits on cards, mirrors with the reading direction, and is off in low performance mode.
- **Colour never carries meaning alone.** `Banner` pairs every tone with an icon and text, and errors are written out under the field.

## Contrast (measured, not assumed)

`web/src/ds/contrast.test.ts` parses `tokens.css` and checks both themes against WCAG 2.2 AA:

- every text token (`ink`, `ink-muted`, `accent`, `secondary`, status colours) at 4.5:1 or more on the canvas, `glass` and `glass-strong`, with the glass composited over the canvas;
- status text and `ink` at 4.5:1 on their own soft backgrounds;
- `accent-ink` on `accent`, and `ink` on `accent-soft`, at 4.5:1;
- the focus colour and `control-border` at 3:1 against what they sit on (WCAG 1.4.11);
- `ink-muted` on the opaque fallback at 4.5:1.

The selected-segment ring was measured when it was introduced (computed styles in the browser): ring against the track 9.4:1 dark and 6.1:1 light, ink on the selected fill 11.4:1 and 15.8:1.

## Type

One family, IBM Plex Sans Arabic, for both scripts. Weights 400, 500, 600, 700, self-hosted and split into Arabic and Latin subsets so a page downloads only the script it shows.

Scale: major third from a 16 px base (spec 9.6).

| Token | Size | Line height | Use |
| --- | --- | --- | --- |
| `text-meta` | 13 px | 1.7 | Hints, captions, secondary labels |
| `text-body` | 16 px | 1.75 | Body and controls |
| `text-lead` | 20 px | 1.7 | Lead paragraphs, large buttons |
| `text-title` | 25 px | 1.5 | Section titles, the product name beside the mark |
| `text-headline` | 31 px | 1.4 | Screen titles (sign-in, settings, chooser, session ended; home greeting on phones) |
| `text-display` | 39 px | 1.3 | Home greeting from 640 px up |
| `text-display-lg` | 49 px | 1.25 | Defined, not used yet |

Arabic keeps line height at 1.7 or more for body sizes and never gets letter spacing (`:lang(ar) { letter-spacing: 0 }`). Headings use `text-wrap: balance` and paragraphs `text-wrap: pretty`. Numbers that line up in columns use the `tabular` utility.

## Material and shape

- **Glass** (`@utility glass`, spec 9.5): `glass` fill, 1 px `glass-border`, 24 px radius, a 1 px inner top highlight, one soft large shadow, `blur(22px) saturate(140%)`. Without `backdrop-filter` support it falls back to `glass-solid`. `Surface` renders it; glass is never nested more than two deep.
- **Bars** (`glass-bar`): the stronger fill, border and highlight without a radius of their own. Used by the sidebar, the floating bottom navigation on phones (which adds the 24 px radius), the offline notice and secondary buttons.
- **Radii**: 14 px for controls (`rounded-control`), 24 px for glass (`rounded-glass`), full for switches and avatars.
- **Low performance mode** (`data-perf="low"`, from settings) removes every blur and the background light.

## Motion

| Token | Default | Reduced |
| --- | --- | --- |
| `--duration-micro` (hover, press, colour) | 110 ms | 0 ms |
| `--duration-component` (open, close) | 180 ms | 90 ms |
| `--duration-screen` (route change) | 240 ms | 90 ms |
| Easing | `cubic-bezier(0.22, 1, 0.36, 1)` (ease-out quint) | same |

Reduced motion follows the OS setting unless the user picked "full" in settings, and the user can also force it on (`data-motion="reduce"`). Under reduced motion, CSS animations collapse to 1 ms and smooth scrolling is off.

## Components

Written in the shadcn/ui manner on Radix primitives, without the shadcn CLI or a class-merging library (D-022). `cx` only joins class names: a component never relies on a later class overriding an earlier one, so **widths come from the caller and sizes from a variant**.

| Component | Notes |
| --- | --- |
| `Button`, `buttonClass` | Variants `primary` (solid accent, one per screen), `secondary` (glass bar), `ghost`, `danger`. Sizes `md` (44 px high), `lg` (48 px), `icon` (44 × 44 square; it must carry an `aria-label`). `loading` shows a spinner, disables the button and sets `aria-busy`. `buttonClass` gives router links the same look. |
| `TextField`, `PasswordField`, `SelectField`, `FieldShell` | Label above, control, then error and hint under it, all linked with `aria-describedby`; `aria-invalid` turns the border to `danger`. Controls are 48 px high. `inputClass` sets no width; the fields add `w-full`. The password field also needs `min-w-0 flex-1`: without them the input's intrinsic width (about 370 px in the Arabic face) made the sign-in page scroll sideways on a 360 px phone. The show-password button is an `icon` button. |
| `Segmented` | Radix RadioGroup; arrow keys follow the reading direction. Selected: `accent-soft` fill, 1 px `accent` ring, medium weight, `ink` text. |
| `Toggle` | Radix Switch, 32 px track with a 44 px touch area. Checked uses the accent fill (a switch's state is its shape and position as well as its colour). The thumb moves toward the end of the line in both directions (tested in Arabic and English). |
| `Banner` | `info`, `success`, `warning`, `danger`; icon + text + colour, and a live region (`status` or `alert`). |
| `Surface` | A `section` with the glass material and 20 or 28 px padding. |
| `Spinner` | Hidden from assistive technology; the button's `aria-busy` carries the state. It stops turning under reduced motion. |
| `AscentLadder` | The signature drawing: each spaced review is a step climbing toward a summit point. Pure SVG geometry, mirrored with the reading direction, `aria-hidden`; its meaning is always written next to it. |
| `BrandMark` | The «أسند» mark; it is not mirrored. |

## Layout and direction

- Arabic first, right to left. `dir` and `lang` are set on `<html>`; only logical properties and `ms-`/`me-`/`ps-`/`pe-`/`start-`/`end-` utilities are used.
- Touch targets are at least 44 × 44 px.
- Breakpoints: Tailwind defaults plus `xs` at 360 px. Screens are checked at 360, 375, 390, 768, 1280 and 1440 px.
- The home screen's two columns stack independently (plan and subjects; ladder and account) so a tall card in one column never stretches the other.
- On wide screens the sidebar names the institute and the top bar does not repeat it; on phones the top bar shows it.
- Focus: one global `:focus-visible` outline, 2 px `focus` colour, 3 px offset; inputs tighten the offset to 1 px.

## How the system is checked

| Check | Where |
| --- | --- |
| Contrast of every token pair, both themes | `web/src/ds/contrast.test.ts` (Vitest) |
| axe (WCAG 2.0, 2.1 and 2.2 A/AA rules) on every screen of the slice, both themes, at 360, 768 and 1280 px; no serious or critical finding allowed | `web/e2e/a11y.spec.ts` |
| No sideways scrolling at 360 px in Arabic and English; compact review rows; one solid accent; switch direction; brand next to the sign-in card | `web/e2e/layout.spec.ts` |
| Screens for the visual review (Arabic and English, 375 and 1440 px, both themes) | `web/e2e/screens.spec.ts` (`ASCEND_E2E_SCREENSHOTS=1`) |
