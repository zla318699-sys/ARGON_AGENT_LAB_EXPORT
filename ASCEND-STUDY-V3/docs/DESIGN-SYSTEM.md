# Design system: Joyful Living Luxury in code

The Art Direction Engine (ADE) is the code. `web/src/ds/tokens.css`, `web/src/styles.css` and `web/src/ds/motion.ts` hold every value. Figma follows them (V5 section 11, decision D-035): `docs/design/tokens.json` is generated from the code, and the Figma variables are made from that file, never typed in by hand. Figma is the reference for layout and flows.
The palette is approved by Zain. The look built from it is still a proposal (D-013, OPEN): see `docs/design/DESIGN-DIRECTION.md`.

The living design system is the page `/design-system`: public, not linked from the app, with specimen text only and no data or requests (D-051). It shows every material, colour, type size, motion value, component and NOVA state, in both themes, and the browser suite checks it.

Where things live:

| What | File |
| --- | --- |
| Colour, glass, glow, shadow and motion tokens, both themes | `web/src/ds/tokens.css` |
| Type scale, radii, Tailwind theme, the five glass grades and their fallbacks, base styles | `web/src/styles.css` |
| Motion values for scripts; may this move; can this device afford it | `web/src/ds/motion.ts` |
| The tokens as data, for Figma | `docs/design/tokens.json`, made by `web/src/ds/token-export.ts` |
| Font faces (IBM Plex Sans Arabic, 400 to 700, Arabic and Latin subsets) | `web/src/ds/fonts.css` |
| Components | `web/src/ds/*.tsx` (exported from `web/src/ds/index.ts`) |
| NOVA | `web/src/ds/nova/` |
| Brand drawings: the mark and the review ladder | `web/src/ds/art/` |
| The gallery page | `web/src/features/design-system/` (its strings travel with it, D-055) |

Tokens are defined once. Tailwind's own palette and fonts are removed (`--color-*: initial`), so a class like `bg-blue-500` produces nothing.

## Two themes: Twilight and Day

Twilight (`data-theme="dark"`, the default) is deep and easy on the eyes, with ambient light. Day (`data-theme="light"`) is bright, warm and layered. The code keeps the names `dark` and `light`; Figma and these docs call them Twilight and Day.

### Canvas, ink and accent

| Token | Twilight | Day | Use |
| --- | --- | --- | --- |
| `canvas-deep` | `#060918` | `#E8EDFA` | Stages and wells below the page |
| `canvas` | `#0B1026` Midnight | `#F5F7FF` Cloud | Page background |
| `canvas-raised` | `#0F1534` | `#FAFBFF` | The top of the page, where light falls |
| `ink` | `#F5F7FF` | `#0B1026` | Text |
| `ink-muted` | `#B8C3D9` | `#475069` | Secondary text, hints |
| `accent` | `#38D9CE` Aurora | `#4F46E5` Indigo Strong | The one primary action, current page, focus |
| `accent-ink` | `#0B1026` | `#FFFFFF` | Text on the accent fill |
| `accent-soft` | Aurora 14 % | Indigo 12 % | Selected state, current page, text selection |
| `secondary` | `#A78BFA` Lavender | `#0F766E` Aurora Deep | Supporting icons |
| `danger`, `success`, `warning`, `info` (+ `-soft`) | rose, mint, amber, Ice Blue | red, green, orange, blue | Status, always with an icon and text |
| `glow-1..4` | Indigo, Aurora, Lavender, champagne | Ice Blue, Aurora, Lavender, peach sunrise | Background light only |

### Semantic accents (V5 section 8)

Each accent has one **fill** that is the same in both themes and always carries `on-fill` text (`#0B1026`), and an **ink** per theme for text and icons on the page (D-048).

| Accent | Fill | Ink, Twilight | Ink, Day |
| --- | --- | --- | --- |
| Champagne gold `gold` | `#E9C67A` | `#F3D58F` | `#7A4A00` |
| Warm coral `coral` | `#FF8A70` | `#FFAD99` | `#A8321A` |
| Peach `peach` | `#FFC9A8` | `#FFD2B5` | `#933A14` |
| Emerald `emerald` | `#34D399` | `#6EE7B7` | `#06664A` |
| Rose `rose` | `#FB7185` | `#FDA4AF` | `#B0123A` |
| Electric sky `sky` | `#38BDF8` | `#7DD3FC` | `#075985` |
| Lavender `lavender` | `#A78BFA` | `#C4B5FD` | `#6D28D9` |
| Aurora `aurora` | `#38D9CE` | `#5EEAD4` | `#0B5F58` |

Subject worlds are aliases of accents (`--world-<w>` and `--world-<w>-ink`): Switching sky, Processors coral, Computer Services emerald, Databases lavender, Visual Basic rose, Windows Systems aurora, Technical Reports gold.

Colour roles name what a colour means, so a screen says `reward` instead of `gold`:

| Role | Accent | Meaning |
| --- | --- | --- |
| `reward` | gold | A real achievement, never a fake one |
| `energy` | coral | Due now |
| `warmth` | peach | Encouragement |
| `growth` | emerald | A correct answer |
| `attention` | rose | Worth another look (never shame) |
| `signal` | sky | Live data in a simulation |

Rules:

- **60-30-10.** Canvas and glass make up most of the screen, ink the next share, and colour about a tenth.
- **One primary action per screen gets the solid accent fill.** Selected states use `accent-soft`, a 1 px `accent` ring and medium weight. `web/e2e/layout.spec.ts` enforces this on the settings screen.
- **Glow only in the background.** `.aurora-backdrop` is a fixed layer of static gradients (four glows and a light band) behind everything. It mirrors with the reading direction and is off in low performance mode.
- **Colour never carries meaning alone.** `Banner` pairs every tone with an icon and text; errors are written out under the field.

## Contrast (measured, not assumed)

Unit tests parse `tokens.css`, following the cascade (a theme inherits what `:root` declares unless it overrides it), and check both themes against WCAG 2.2 AA:

- `web/src/ds/contrast.test.ts`: every text token at 4.5:1 or more on the canvas, `glass` and `glass-strong`; status text on its soft background; `accent-ink` on `accent`; focus and `control-border` at 3:1.
- `web/src/ds/tokens.test.ts`: `ink` and `ink-muted` at 4.5:1 on every translucent grade over the canvas and over each glow; every fallback within 2/255 per channel of its grade composited over the canvas; every accent ink at 4.5:1 on the canvas, on every grade over every backdrop and on `surface`; `on-fill` at 4.5:1 on every fill; every `var(--x)` names a declared token.

Tokens cannot see what a screen paints behind text, so the browser measures that too: the Visual Quality Auditor (`web/e2e/visual-quality.ts`, D-053) hides the text, captures what is painted, and compares each line of text with every pixel under it. On `/design-system` every line, in both themes, at 360 and 1280 px, must reach 4.5:1. Its first run found text at 1.06:1 over a light behind Twilight glass; the stage was redesigned, not the test. Inactive controls are exempt, as WCAG 1.4.3 allows.

## Living Liquid Glass (V5 section 9)

Five grades, from clearest to most solid (D-049). `Surface` takes `grade`; `glassClass(grade)` gives the class for any element.

| Grade | Class | Twilight fill | Day fill | Use |
| --- | --- | --- | --- | --- |
| Clear | `glass-clear` | white 3.5 % | white 36 % | Chips over art and scenes, never long text |
| Frosted (default) | `glass` | white 6 % | white 62 % | The usual card |
| Satin | `glass-satin` | white 9 %, lens sheen | white 78 %, lens sheen | Reading surfaces: lessons and questions |
| Aurora | `glass-aurora` | indigo 16 %, gradient edge, sheen | indigo-tinted 72 %, gradient edge, sheen | The one featured item of a screen |
| Solid premium | `surface-solid` | `#171D40` | `#FFFFFF` | Dense content, and anything over moving content |

Every translucent grade shares one optics: a 1 px `glass-border`, the 24 px radius, a 1 px inner highlight at the top and a lowlight at the bottom, one soft shadow, and `blur(22px) saturate(140%)`. The sheen sits where light enters (top start, mirrored in Arabic). The grades live in `@layer components`, so a utility class on the same element still wins.

`backdrop-filter` alone is not enough. Each grade has an opaque fallback (`--glass-solid` and its siblings) equal to the grade composited over the canvas, used when:

| Condition | Result |
| --- | --- |
| The browser has no `backdrop-filter` | Opaque fill, same look |
| Low performance mode (`data-perf="low"`) | Opaque fill, no blur |
| `prefers-reduced-transparency` | Opaque fill, no blur |
| `prefers-contrast: more` | Opaque fill, no blur, `control-border` edge |
| `forced-colors: active` | System colours, a `CanvasText` border, no sheen or gradient edge |

Bars (`glass-bar`: sidebar, bottom navigation, offline notice, secondary buttons) use the stronger fill and fall back to `--glass-strong-solid` under the same conditions. Menus and toasts sit on `surface`.

## Type

One family, IBM Plex Sans Arabic, for both scripts. Weights 400 to 700, self-hosted and split into Arabic and Latin subsets so a page downloads only the script it shows. Scale: major third from a 16 px base.

| Token | Size | Line height | Use |
| --- | --- | --- | --- |
| `text-meta` | 13 px | 1.7 | Hints, captions, secondary labels |
| `text-body` | 16 px | 1.75 | Body and controls |
| `text-lead` | 20 px | 1.7 | Lead paragraphs, large buttons |
| `text-title` | 25 px | 1.5 | Section titles |
| `text-headline` | 31 px | 1.4 | Screen titles |
| `text-display` | 39 px | 1.3 | Home greeting from 640 px up |
| `text-display-lg` | 49 px | 1.25 | The design-system title on wide screens |
| `text-display-xl` | 61 px | 1.2 | Hero moments (Home and Subject Universe, T05 and T06) |

Arabic keeps line height at 1.7 or more for body sizes and never gets letter spacing. Headings use `text-wrap: balance` and paragraphs `text-wrap: pretty`. Numbers that line up use `tabular`.

## Depth and shape

- **Shadows**: `shadow-rest`, `shadow-raised`, `shadow-float` (indigo-tinted in Day, deep in Twilight), plus `shadow-glass` for glass.
- **Radii**: 14 px for controls (`rounded-control`), 24 px for glass (`rounded-glass`), full for switches and avatars.

## Motion (V5 section 19)

| Token | Default | Reduced | Use |
| --- | --- | --- | --- |
| `--duration-micro` | 110 ms | 0 ms | Press, hover, colour |
| `--duration-component` | 180 ms | 90 ms | Open and close |
| `--duration-screen` | 240 ms | 90 ms | Moving between screens |
| `--duration-celebrate` | 640 ms | 90 ms | A real achievement only; simulations may also run longer |
| `--ease-out-quint` | `cubic-bezier(0.22, 1, 0.36, 1)` | same | Everything that answers the student |
| `--ease-emphasis` | `cubic-bezier(0.34, 1.36, 0.64, 1)` | same | A small overshoot for a pop; never a bounce |
| `--ease-in-out` | `cubic-bezier(0.37, 0, 0.63, 1)` | same | Breathing and floating |

`web/src/ds/motion.ts` gives scripts the same values (`DURATION`, `EASE`; `motion.test.ts` keeps them equal to the stylesheet) and two decisions:

- **May this move?** `useReducedMotion()` follows the student's setting (`data-motion`) and otherwise the OS. Under reduced motion CSS animations collapse to 1 ms and smooth scrolling is off.
- **Can this device afford it?** Low performance mode turns on when the student asks for it, or by itself on a device that reports 2 GB of memory or less, 2 cores or fewer, or Save-Data (D-050). A browser that reports nothing is not treated as weak.

No animation loops forever unless it shows real ongoing work (the spinner, only while something is loading). `web/e2e/support.ts`'s `settle()` fails a test while any animation is still running, which is how a stuck spinner in the gallery was caught.

Buttons sink to 98 % on press at the micro duration. Component and screen transitions arrive with the app shell in T05.

## NOVA (V5 section 18)

`<Nova state=… />` draws NOVA as SVG: an iridescent droplet (Lavender, Aurora and Sky) with blush cheeks and an orbit ring, after the NOVA set in Figma. Thirteen states, each with its own face (eyes, mouth and a small prop) and a real moment in the app (D-052):

| State | Face | Prop | When |
| --- | --- | --- | --- |
| `welcome` | open eyes, grin | sparkle | First screen of a session |
| `idle` | open eyes, soft mouth | none | Resting beside content |
| `thinking` | eyes up, "o" | three dots | Working something out |
| `explaining` | open eyes, talking | note | A lesson step |
| `encouraging` | happy eyes, smile | heart | After effort, whatever the result |
| `hinting` | one raised brow | bulb | A hint is offered |
| `correct` | happy eyes, grin | check | A correct answer |
| `incorrect` | concerned eyes, wavy mouth | retry arrow | Worth another look; never sad |
| `achievement` | star eyes, smile | medal | A real achievement |
| `celebration` | star eyes, grin | confetti | A milestone |
| `focus` | calm eyes, flat mouth | target | Focus mode (or hidden) |
| `simulation` | eyes to the side | pointer | Guiding a simulation |
| `revision` | open eyes, smile | clock | A review is due |

Each state has its own spoken name in Arabic and English (`nova.states.*`). NOVA moves a set number of times when her state changes (float, blink, hop, glow, at most 6 s) and then rests; nothing loops. Under reduced motion she is still. `presence="still"` keeps her still and `presence="hidden"` removes her (focus mode). `decorative` takes her out of the accessibility tree when the text beside her already says what she means.

## Components

Written in the shadcn/ui manner on Radix primitives, without the shadcn CLI or a class-merging library (D-022). `cx` only joins class names, so **widths come from the caller and sizes from a variant**.

| Component | Notes |
| --- | --- |
| `Button`, `buttonClass` | Variants `primary` (solid accent, one per screen), `secondary` (glass bar), `ghost`, `danger`. Sizes `md` (44 px), `lg` (48 px), `icon` (44 × 44; needs an `aria-label`). `loading` shows a spinner, disables the button and sets `aria-busy`. |
| `TextField`, `PasswordField`, `SelectField`, `FieldShell` | Label above, control, then error and hint linked with `aria-describedby`; `aria-invalid` turns the border to `danger`. Controls are 48 px high. |
| `Segmented` | Radix RadioGroup; arrow keys follow the reading direction. |
| `Toggle` | Radix Switch, 32 px track with a 44 px touch area; the thumb moves toward the end of the line in both directions. |
| `Banner` | `info`, `success`, `warning`, `danger`; icon, text and colour, and a live region unless `live="off"`. |
| `Surface` | A `section` in one of the five glass grades, with 20 or 28 px padding. |
| `Spinner` | Hidden from assistive technology; still under reduced motion. |
| `Nova` | See above. |
| `AscentLadder` | The review ladder: each spaced review is a step toward a summit. Mirrored with the reading direction, `aria-hidden`; its meaning is always written beside it. |
| `BrandMark` | The «أسند» mark; never mirrored. |

## Layout and direction

- Arabic first, right to left. `dir` and `lang` are set on `<html>`; only logical properties and `ms-`/`me-`/`ps-`/`pe-`/`start-`/`end-` utilities are used.
- Touch targets are at least 44 × 44 px.
- Breakpoints: Tailwind defaults plus `xs` at 360 px. Screens are checked at 360, 375, 390, 768, 1280 and 1440 px.
- Focus: one global `:focus-visible` outline, 2 px `focus` colour, 3 px offset.

## How the system is checked

| Check | Where |
| --- | --- |
| Contrast of every token pair and every grade, both themes | `web/src/ds/contrast.test.ts`, `web/src/ds/tokens.test.ts` |
| Motion values equal to the brief and to the stylesheet; reduced motion; adaptive performance | `web/src/ds/motion.test.ts`, `web/src/app/apply-settings.test.tsx` |
| The five grades and their classes | `web/src/ds/Surface.test.tsx` |
| NOVA: thirteen distinct faces and names, still under reduced motion, hidden and decorative | `web/src/ds/nova/Nova.test.tsx` |
| `docs/design/tokens.json` equal to what the code gives | `web/src/ds/token-export.test.ts` |
| Glass in a real browser: blur and translucency; opaque under low performance, more contrast and forced colours; NOVA's animations finite and still under reduced motion; axe in both themes at 360 and 1280 px; every line of text at 4.5:1 over what is painted | `web/e2e/design-system.spec.ts` |
| axe on every screen of the slice | `web/e2e/a11y.spec.ts` |
| No sideways scrolling, one solid accent, switch direction | `web/e2e/layout.spec.ts` |
| Screens for the visual review | `web/e2e/screens.spec.ts` (`ASCEND_E2E_SCREENSHOTS=1`) |
