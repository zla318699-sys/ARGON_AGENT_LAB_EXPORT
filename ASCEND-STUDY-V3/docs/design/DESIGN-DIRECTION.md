# Design direction: a proposal for Zain's review

**Status: OPEN (decision D-013).** This is a visual proposal built on the approved Aurora Glass palette. Spec 9.4 says the earlier Aurora Glass design was not accepted, and an approved palette is not an approved look. Nothing here is final until Zain accepts it after seeing it.

The token and component rules behind these screens are in `docs/DESIGN-SYSTEM.md`.

## The idea

ASCEND is somewhere to study after school and late at night, so the proposal treats the screen as a calm night sky.

- **Material:** a deep Midnight canvas with one horizon of aurora light at the top, in the background only. Content sits on frosted glass. The light theme turns this into ice: Cloud canvas, white glass, an Ice Blue horizon.
- **Signature, used in one place:** the **review ladder** («سلّم المراجعة»). Each spaced review is a step that climbs toward a summit point, which echoes the product's name (أسند, "ascend"). It is drawn from the student's real review schedule, mirrors with the reading direction, and always has its meaning written beside it.
- **Restraint everywhere else:** one typeface (IBM Plex Sans Arabic), one solid accent for the one primary action on a screen, no stat tiles, no decorative gradients on cards, no rows of identical cards.
- **Arabic first:** every screen is designed right to left and checked in English left to right.

## Screens in this proposal

All screens use synthetic demo data from the seed (two demo institutes). They were captured from the production build, running against the real API, by `web/e2e/screens.spec.ts` at 2x density. Phone captures are 375 px wide and run the full page height; desktop captures are 1440 px wide.

| Screen | File in `docs/design/screens/` | What to look at |
| --- | --- | --- |
| Sign-in, phone, dark | `login-ar-dark-375.jpg` | Brand mark above a single glass card; the one solid button |
| Sign-in, desktop, light | `login-ar-light-1440.jpg` | Two columns: brand and a short promise, then the card |
| Sign-in, phone, English, light | `login-en-light-375.jpg` | Left-to-right mirror of the same layout |
| Home, phone, dark | `home-ar-dark-375.jpg` | Greeting, today's plan, subjects (empty until T04), ladder, account |
| Home, desktop, light | `home-ar-light-1440.jpg` | Two independent columns: plan and subjects; ladder and account |
| Home, desktop, English, dark | `home-en-dark-1440.jpg` | The ladder climbing left to right |
| Settings, phone, dark | `settings-ar-dark-375.jpg` | Long form in sections; segmented choices; review steps editor |
| Settings, desktop, light | `settings-ar-light-1440.jpg` | The same form on a wide screen |
| Institute chooser, phone, dark | `institute-chooser-ar-dark-375.jpg` | For an account in two institutes |
| Account menu, phone, dark | `account-menu-ar-dark-375.jpg` | Theme, language and sign-out without leaving the page |
| Session ended, phone, dark | `session-ended-ar-dark-375.jpg` | Why the user was signed out, and one way back |
| Design system, desktop, Day | `design-system-ar-light-1440.jpg` | The five glass grades over subject lights, colour, type, motion, every component and NOVA's thirteen states |
| Design system, phone, Twilight | `design-system-ar-dark-375.jpg` | The same page in one column |

The design-system captures are saved at 1x because the page is very long; the rest are 2x. Recaptured at the T04 code checkpoint with the V5 tokens and glass.

To recapture all 32 images (eight screens, each in four combinations of language, width and theme), start the test database as `docs/TESTING.md` describes, then run `ASCEND_E2E_SCREENSHOTS=1 npm run e2e -- --project=screens` in `web/`. The images land in `web/test-results/screens/`, which the next browser run clears.

## What changed in this review pass

Each change started from a failing browser test in `web/e2e/layout.spec.ts`, which now guards it:

1. **Today's plan no longer stretches** to the height of the column beside it. The two home columns stack independently.
2. **The institute name appears once** on desktop (in the sidebar), not in the sidebar and the top bar.
3. **Accent restraint:** selected options in settings were five solid accent blocks next to the Save button. They now use a soft tint, a thin accent ring and medium weight, so «احفظ الإعدادات» is the only solid accent on the screen.
4. **Review steps fit a phone:** each step (number, amount, unit, remove) is one compact row at 360 px; the remove button is a 44 px icon button.
5. **No sideways scrolling at 360 px** on sign-in, session-ended, home or settings, in Arabic and English. The password field's own width had pushed sign-in to 469 px.
6. **The brand sits with the sign-in card** on phones instead of floating at the top of the screen.
7. **English copy:** the session-ended text no longer reads "after 30 days after sign-in".

## Questions for Zain

D-013 closes when these are answered:

1. **Direction:** keep this quiet Aurora Glass direction, or ask for an alternative before more screens are built on it?
2. **Signature:** is the review ladder the right signature, and is it right that it appears on home only for now?
3. **Default theme:** dark stays the default (the spec calls dark the default); light is one tap away. Keep it?
4. **Light-theme accent:** the spec's palette notes call Aurora Deep "the accent in light mode", but its semantic token list sets the light accent to Indigo Strong and uses Aurora Deep as the secondary colour. The build follows the token list. Confirm which one you meant.

## Not covered by these screens

- **A real phone.** The screens come from a desktop browser at phone sizes. Installing the app and signing in on a real phone has not been tested (BLOCKED: no device here).
- **Figma.** The spec's Figma map of screens and flows could not be made: the network proxy refuses the Figma connection (D-012, BLOCKED).
- **Later screens.** Subjects, study, exams, memory and the teacher studio come in later tasks and will get their own review captures.

## Follow-ups noted during the review

- Settings on desktop is one long column. A short section index beside it would help once more sections exist.
- The ladder currently shows the schedule. It should show the student's real progress once the memory engine exists (T08).
