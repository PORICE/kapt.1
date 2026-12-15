# Design System Alignment Plan & Tracker

Source of truth: the live design-system reference at `/design-system` (route renders `src/sections/DesignSystemSections.tsx` -> `src/preview/DesignSystem.tsx`, styled by `src/preview/preview.css`, tokens in `src/design-system/tokens.ts`).

Goal: make the KAPT app UI match the design-system reference (visual language, tokens, components, states) as closely as possible without breaking app behavior/routes/data.

## Design-system reference (extracted from source)

### Tokens (`src/design-system/tokens.ts`)
- **Light palette:** canvas `#F6F6F6`, surface `#FFFFFF`, panel `#F6F6F6`, ink `#1C1B18`, muted `#60605D`, line `#E8E8E6`, primary `#201F1B`, inverse `#FFFFFF`, accent `#ED592B`, sunrise `#F99361`, sunset `#E95226`, success `#197B4B`, positive `#EAF9EF`, danger `#A13A40`, negative `#FDEEEF`, warning `#93670B`, inactive `#737370`.
- **Dark palette:** canvas `#121210`, surface `#1E1E1C`, panel `#292927`, ink `#FAF9F6`, muted `#BDBDB8`, line `#393936`, primary `#F6F5F0`, inverse `#1B1A18`, accent `#FF8153`, success `#7DE3A7`, positive `#173B29`, danger `#FF9FA3`, negative `#422729`, warning `#FFD66B`, inactive `#B0AEA7`.
- **Typography (Geist Sans, same family):** Greeting 36/600/1.2, Heading 18/500/1.3, Stat 32/500/1.18, Body 16/400/1.5, Label 14/400/1.45, Header 13/500/1.4, Caption 12/400/1.4.
- **Radii:** card 24px, panel 16px, input 12px, pill 999px.
- **Spacing:** 4 / 8 / 12 / 16 / 24 / 32 px.
- **Gradients:** featured `linear-gradient(170deg,var(--ds-sunrise),var(--ds-sunset) 92%)`; graphite `linear-gradient(175deg,#363531,#1C1B17 70%)`.
- **Shadow:** soft card `0 3px 16px rgb(0 0 0/.03)`.
- **CSS var mapping:** `variables()` emits `--ds-*` (page/canvas, ink, surface, panel, line, primary, inverse, accent/fill, hover, subtle/muted, success/danger/warning/soft, radii, spacing, type tokens).

### Visual patterns (`src/preview/preview.css`)
- Canvas page background; white surface cards (radius 24, soft shadow); nested panel surfaces (radius 16, panel bg).
- **Primary action:** dark pill (`primary` bg, `inverse` text). **Secondary:** panel bg / line hover.
- **Inputs/selects:** min-height 44px, 12px radius, line border, panel/surface bg; focus uses accent outline.
- **Focus:** `outline: 2px solid var(--accent)` + offset 2px.
- **Hover:** primary brightens (`filter: brightness`); icon/secondary/outline controls get line bg; subtle lift on interactive cards.
- **Press:** `scale(.98)` (reduced-motion aware). Motion: 150ms hover/feedback, 100ms press, 200ms theme.
- **Status/deltas:** semantic colors + soft backgrounds (positive/negative/warning).
- **Tables:** panel header, rounded row ends, hover/selected panel bg, compact header typography.

## Conflict / decision note (important)
- 2026-12-15 the user requested "all main buttind to be E95226" and commit `a1e4cf9` applied it (`--primary: #E95226`).
- The design-system reference uses **dark primary (`#201F1B`)** for main actions; `#E95226`/sunset is used as **accent/gradient** (not the primary button fill).
- This plan follows the latest instruction: **"make my site look exactly like this [design system]"**. DS-02/DS-03 therefore realign primary buttons to the reference (dark primary). If E95226-primary must override, revert DS-02/DS-03 after confirmation.

## What needs to be updated (implementation list)

1. **Global design tokens/theme** — make app `--ds-*` / semantic vars resolve to the design-system palette (light + dark), including primary/inverse/accent/sunrise/sunset/link/fill, surfaces, borders, shadows, radii, and motion vars. Remove the hardcoded E95226 primary override so tokens match reference.
2. **Shared button system** — align `src/components/ui/button.tsx` + primitives so default/primary = dark pill primary, secondary = panel/hover-line, outline/ghost/destructive states match reference; keep loading/disabled/focus/press behavior.
3. **Form controls** — align input/select/textarea/search styling (44px min height, 12px radius, line border, panel/surface bg, accent focus, placeholder muted).
4. **Cards/panels/surfaces** — align `.kapt-card`/panel/surface treatments to radius 24/16, soft shadow, line borders, panel nesting.
5. **Typography & spacing** — align heading/body/label/caption sizes/weights/line-heights to scale tokens; keep responsive clamp safety.
6. **App shell/navigation** — align topbar/sidebar/capsule controls to reference (surface capsule, pill controls, active primary state, icon sizing) where structure allows.
7. **Tables/status/data viz** — align table header/row styling, status chips, deltas, chart accents to reference semantics.
8. **Page-level passes** — verify/fix key dashboard screens (admin exhibitions, organiser, exhibitor, partner, public) for regressions after token/component changes.
9. **QA + tracker updates** — typecheck/build after each change, update this tracker with status/commit, push each change.

## Implementation tracker

Status: `[ ]` pending, `[~]` in progress, `[x]` done, `[!]` blocked/needs decision.

| ID | Area | What needs to change | Files (expected) | Status | Commit |
|---|---|---|---|---|---|
| DS-01 | Tracker/plan | Add implementation plan + update list + tracker grounded in design-system reference. | `docs/DESIGN-SYSTEM-ALIGNMENT.md` | [x] | `656fe56` |
| DS-02 | Global tokens/theme | Align app CSS variables to design-system tokens (light+dark): primary/inverse/accent/surfaces/line/radii/shadows/gradients/motion. Restore reference primary (dark) instead of hardcoded E95226. | `src/index.css` | [x] | `b6ab0e5` |
| DS-03 | Buttons | Align shared button variants/sizes/states to design system (primary dark pill, secondary panel, outline, hover/focus/press/disabled/loading). | `src/components/ui/button.tsx`, `src/index.css` | [x] | `3cae56b` |
| DS-04 | Inputs/forms | Align input/select/textarea styling to design system (12px radius, 44px min height, line border, focus accent, panel/surface bg). | `src/index.css`, `src/components/ui/input.tsx` | [x] | `b8b5ca4` |
| DS-05 | Cards/panels/surfaces | Align card/panel/surface radius, shadow, border, nesting to reference. | `src/index.css`, `src/design-system/components/Primitives.tsx`, `src/components/ui/card.tsx` | [x] | `fe7aed0` |
| DS-06 | Typography | Align type scale/weights/line-heights to design-system tokens; keep responsive safety. | `src/index.css`, `src/design-system/components/Primitives.tsx` | [x] | `e3e2a8b` |
| DS-07 | Navigation/shell | Align topbar/sidebar/capsule active/hover/icon treatments to reference. | `src/App.tsx`, `src/index.css` | [x] | `dfaa486` |
| DS-08 | Tables/status/badges | Align tables/status pills/deltas/chart accents to reference semantics. | `src/design-system/components/AdminDataTable.tsx`, `src/design-system/components/DataViz.tsx`, `src/design-system/components/Primitives.tsx` | [x] | `d0acfc3` |
| DS-09 | Dashboard page pass | Fix visual regressions on key dashboard pages after system changes. | `src/pages/PublicCalendarPage.tsx`, `src/pages/OnboardingView.tsx`, `src/components/LegalAcceptancePanel.tsx`, `src/components/ExhibitorReportsPanel.tsx` | [x] | `318fa20` |
| DS-10 | QA/verification | Typecheck/build + visual smoke checks; record gaps. | tracker | [x] | this commit |

## Update log

- 2026-12-15: Created plan/tracker from `/design-system` source (`tokens.ts`, `preview.css`, `DesignSystem.tsx`). DS-01 done (`656fe56`).
- 2026-12-15: DS-02 done - restored primary/foreground to design-system tokens (`--ds-primary`/`--ds-inverse`), muted/destructive-foreground aligned in `src/index.css` (`b6ab0e5`).
- 2026-12-15: DS-03 done - aligned shared button variants to reference (dark primary pill hover brightness, secondary hover=line, accent=featured gradient, link token) and button hover CSS (`src/components/ui/button.tsx`, `src/index.css`) (`3cae56b`).
- 2026-12-15: DS-04 done - aligned form control focus ring to accent and input radius/bg to design-system tokens (`src/index.css`, `src/components/ui/input.tsx`) (`b8b5ca4`).
- 2026-12-15: DS-05 done - aligned card/panel surfaces to reference softness (24px cards, 16px panels, softer shadow, nested panel shadow removed) (`src/index.css`, `src/design-system/components/Primitives.tsx`, `src/components/ui/card.tsx`) (`fe7aed0`).
- 2026-12-15: DS-06 done - aligned typography to DS scale (Greeting/Heading/Stat/Body/Label/Caption), tuned card heading/subtitle styles, kept responsive clamps (`src/index.css`, `src/design-system/components/Primitives.tsx`) (`e3e2a8b`).
- 2026-12-15: DS-07 done - aligned shell nav capsule styling to reference (surface capsule topbar nav, primary active pill, muted/line hover states, 42px/44px nav targets, sidebar active indicator uses primary) (`src/App.tsx`, `src/index.css`) (`dfaa486`).
- 2026-12-15: DS-08 done - aligned chart active accents to DS accent token (funnel/dot-matrix), aligned table selection controls to accent, aligned semantic status info tone (`src/design-system/components/DataViz.tsx`, `src/design-system/components/AdminDataTable.tsx`, `src/design-system/components/Primitives.tsx`) (`d0acfc3`).
- 2026-12-15: DS-09 done - page regression pass across admin/organiser/exhibitor/partner/public/onboarding/support/reporting surfaces; replaced hardcoded selected/CTA states using `bg-foreground/text-inverse` with DS primary tokens (`PublicCalendarPage`, `OnboardingView`, `LegalAcceptancePanel`, `ExhibitorReportsPanel`). No remaining `text-inverse`/`bg-brand` hardcoded usages in src (`318fa20`).
- 2026-12-15: DS-10 QA (browser smoke via Playwright/browser tool, dev server http://localhost:3000):
  - /design-system reference: **renders** (title "KAPT · Design system"; snapshot shows DS content). Computed tokens observed: --primary #F6F5F0, --accent #FF8153, --canvas #121210, --surface #1E1E1C, --radius 24px; primary button rgb(246,245,240)/rgb(27,26,24) radius 999px; card rgb(30,30,28) radius 24px shadow 0 3px 16px rgb(0 0 0/.03). One console error: React script-tag warning from /@vite/client (pre-existing dev warning).
  - #admin/exhibitions (target URL) and #calendar: **blocked by Vite import-analysis overlay** ("Failed to resolve import \"jspdf\" from src/utils/viewExport.ts") because node_modules missing jspdf/jspdf-autotable added by remote 0e0d760. App routes could not render for visual comparison.
  - Build/typecheck: `vite build`/`tsc --noEmit` fail locally for same missing deps; DS-touched-file errors = none (only missing-dep errors).
  - Gaps / next manual checks (after `npm install` in kapt.1): confirm admin/organiser/exhibitor/partner dashboard pages, public calendar, onboarding, legal/support/reporting flows visually match DS (primary dark pills, 24px cards/16px panels, DS type scale, accent focus ring, nav capsule) on desktop+mobile widths and light/dark.
- 2026-12-15: Shell/nav follow-up - moved topbar action controls (theme toggle, export menu, workspace search, sign-in/profile menu) into a left sidebar; removed nav max-width cap so the module nav stretches (`src/App.tsx`).
- 2026-12-15: Shell/nav restructure - topbar now shows only 5 main pages (Calendar, Dashboard, Exhibitions, Design system, Onboarding); left sidebar lists all menu items plus the topbar action controls (`src/App.tsx`).
