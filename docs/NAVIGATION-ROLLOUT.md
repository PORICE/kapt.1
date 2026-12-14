# Phase 2 · Navigation and mobile layout

| Change | Status |
| --- | --- |
| Dock | Removed |
| Desktop | Implemented |
| Mobile | Implemented |
| Verification | Implemented |

## Implementation log
- **Dock** — Compact desktop module icons use a 150px cosine curve, damped Motion springs and a 3px horizontal lift. The active circle grows with its icon. Labels respond to hover and keyboard focus. Touch and reduced motion skip magnification.
- **Desktop** — Removed the duplicate dashboard links from the header. All destinations stay in the sidebar and search. Expanded navigation retains text labels and role groups.
- **Mobile** — Fixed four shortcut positions and one menu entry. The selected page stays in the header. The bottom navigation sits outside the scrolling content with safe-area spacing. Hid the decorative dashboard footer on phones and removed the redundant single Calendar strip during onboarding.
- **Dock removed** — Restored the static sidebar icons and original tooltips. Retained the Phase 2 header and mobile layout.
- **Verification** — TypeScript and production build passed. Browser checks confirmed fixed icon sizes and positions during hover, working tooltips and mobile navigation across all four roles.
