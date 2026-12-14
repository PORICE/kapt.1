# Phase 4 · Data display

[Before and after](http://localhost:3000/build/phase4/index.html) · [Local app](http://localhost:3000/)

| Stage | Status |
| --- | --- |
| Baseline | Implemented |
| Tables | Implemented |
| Charts | Implemented |
| Status indicators | Implemented |
| Verification | Implemented |

## Implementation log
- **Baseline** — Captured 48 views using local sample data in light and dark themes and at 320px mobile width. Included six months of sample commercial activity.
- **Tables** — Aligned table columns with 12px outer insets, 46px headers and 54px minimum body rows. Added visible sort controls and stationary row highlights for keyboard focus, selection and hover.
- **Charts** — Aligned trend lines and labels on one time axis, preserved the peak marker and made small values legible. Narrow charts show fewer labels while the accessible table retains all values. Strengthened activity dots and allowed breakdown amounts to wrap.
- Kept the period label with each chart coordinate to bind tick positions to the plotted series.
- **Status indicators** — Removed badge padding and clipping. Colour dots sit next to readable labels in both themes. Table labels use 13px text and longer statuses wrap on narrow screens.
- Added browser regression checks for the 12-month chart, expanded data table, account sorting and selection.
- **Verification** — TypeScript, production build, UI standards and browser regression checks passed. Checked chart expansion at widths of 320, 768, 1024 and 1533px. Verified all 288 comparison images load. The local test setup blocks publishing, which can show an admin warning in the screenshots.
- [Commercial chart](http://localhost:3000/build/phase4/index.html#20/light) · [Admin table](http://localhost:3000/build/phase4/index.html#21/light) · [Public calendar](http://localhost:3000/build/phase4/index.html#18/light) · [Live app](http://localhost:3000/)
