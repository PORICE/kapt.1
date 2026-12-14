# Phase 3 · Cards, spacing, buttons and inputs

[Local app](http://localhost:3000/) · [Design reference](http://localhost:3000/design-system)

| Stage | Status |
| --- | --- |
| Baseline | Implemented |
| Cards | Implemented |
| Spacing | Implemented |
| Buttons | Implemented |
| Inputs | Implemented |
| Verification | Implemented |

## Implementation log
- **Baseline** — Captured 48 screens in light, dark and 320px mobile views using local fixtures.
- **Cards** — Applied the shared 24px surface and soft shadow to charts, action summaries, rentals and product cards. Neutral inset panels use 16px corners and a separate dark theme fill. Kept status and selection borders.
- **Spacing** — Replaced fluid card padding with 16px below 1024px and 24px on desktop. Card grids use 16px gutters. Shared headings wrap actions with an 8px row gap.
- **Buttons** — Secondary actions now use the soft panel fill. Explicit outlines remain available. Long labels wrap, large actions have wider padding and loading buttons keep their label width with a centred spinner.
- **Inputs** — Aligned native and shared fields with 44px minimum height, 12px corners and inset spacing. Strengthened labels, preserved icon space, and moved the Exclusives search focus indicator onto its full container.
- Kept error borders visible during hover and applied the same minimum height to native and shared text areas.
- **Verification** — Built the app and checked TypeScript, spacing, focus, navigation across 35 role destinations, and the Exclusives flow. All 288 screenshots decoded on localhost. No horizontal page overflow was reported in the updated captures.
- [Before and after](http://localhost:3000/build/phase3/index.html) · Local review gallery in ignored build output. Uses fixture data, with light and dark desktop screens plus the first 790px at 320px mobile width.
- [Onboarding](http://localhost:3000/build/phase3/index.html#1/light) · [Consent](http://localhost:3000/build/phase3/index.html#16/light) · [Organiser](http://localhost:3000/build/phase3/index.html#11/light) · [Public](http://localhost:3000/build/phase3/index.html#18/light) · [Super Admin](http://localhost:3000/build/phase3/index.html#20/light) · [Exhibitor](http://localhost:3000/build/phase3/index.html#31/light) · [Partner](http://localhost:3000/build/phase3/index.html#41/light)
- **Super Admin Overview** — Reproduced a 77px overlap at 1533px with dated revenue. Reserved separate rows for the period selector, chart and invoice summary above Operations requiring attention.
