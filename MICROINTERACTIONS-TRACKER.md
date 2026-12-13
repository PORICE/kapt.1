# KAPT microinteractions · Option A

13 December 2026 · [Live comparison guide](http://localhost:3000/docs/microinteractions/index.html) · [Application](http://localhost:3000/)

Baseline is the local shadcn migration including pending edits. No changes to storage, permissions or action handlers. Reduced motion skips travel, counting and hover effects. Use sample data for checks.

| ID | Interaction | Before | After | How to check | Status |
|---|---|---|---|---|---|
| MI-1 | Button press | CSS 0.98 press | 0.96 spring and release | Design system reference → Component preview. Hold Space on Outline, then release. | Implemented |
| MI-2 | Tab indicator | Selected fill jumps | Shared fill slides and resizes | Public calendar → switch List view and By month quickly. Try Leads and Connect too. | Implemented |
| MI-3 | Counters | Metrics change instantly | Visible metrics count once and retarget | Organiser → Analytics or Partner → Overview. Switch away and back. | Implemented |
| MI-4 | Expanding details | Content appears instantly | Size and fade on existing details | Exhibitor → Service directory → Request a quote → Cancel. Use a sample listing. | Implemented |
| MI-5 | Magnetic CTA | Stationary action | Desktop attraction bounded to 8px | Organiser → Overview. Move the mouse across New exhibition without clicking. | Implemented |
| MI-6 | Spotlight | Static cards | Soft pointer highlight | Move across Overview cards with a mouse. Compare with touch. | Implemented |
| MI-7 | Icon changes | State icons swap | Rotating disclosure and state icons | Open the account menu, collapse the sidebar or toggle Add meeting in Connect. | Implemented |
| MI-8 | Action labels | Tooltip pops in | Label reveals without pushing siblings | Collapse the sidebar. Tab through the icons and hover on desktop. | Implemented |
| MI-9 | Directional steps | Instant step replacement | Next enters from right and Back from left | Use previous and next on an Overview insight or in public booking. Stop before submission. | Implemented |
| MI-10 | Sorting and filtering | Rows jump | Moved rows glide and briefly brighten | Super Admin → Accounts. Sort a column twice and filter. Try public exhibition sorting. | Implemented |
| MI-11 | Drag and drop | No reordering | Deferred under Option A | Existing Checklist order and controls stay unchanged. | Deferred |
| MI-12 | Interruptibility | Entrance animations restart | Reverse from current position | Rapidly toggle sidebar and account menu. Open Help & Support and press Escape. | Implemented |
| MI-13 | Removal and Undo | Rows disappear immediately | Collapse removed rows and animate restored rows | Use the safe replay here. Only existing bulk account decisions support Undo. Do not delete real tasks or expenses. | Implemented |

## Implementation log

- **MI-1** Shared Motion spring handles pointer and keyboard press, release, cancellation and preference changes.

- **MI-12** Retargetable transitions for Radix overlays, native navigation and disclosures. Radix still owns focus and unmounting.

- **MI-2** Shared layout indicators slide between existing segmented choices, preview tabs and dashboard links.

- **MI-7** Chevron, meeting editor and sidebar icons transition with state.

- **MI-8** Reveal existing accessible labels via clipped tooltips and cover compact Help and sidebar controls without layout shifts.

- **MI-3** CountUp preserves the final string for assistive technology and reserves its width. Only summary figures tween.

- **MI-4** Existing detailed quote and meeting controls reveal smoothly. Native disclosures animate where supported.

- **MI-9** Booking, onboarding, calendar and insight direction follows navigation including carousel wrap.

- **MI-10** Stable record keys drive position transitions in tables, search results, marketplace, support and operating lists.

- **MI-13** Inert exiting rows fade and collapse. Existing Sonner bulk Undo remains the only account restore path. No new delete or restore logic.

- **MI-5** Opt-in magnetic feedback on existing primary actions. Pointer tracking requires a mouse, fine pointer and hover.

- **MI-6** Scoped radial highlights follow a mouse on featured cards. Keyboard focus uses a centred highlight.

- **MI-10** Forwarded animation styles through SurfaceCard and kept list content visible on initial render.

- **MI-12** Split Motion layout features into a deferred chunk after the initial bundle check. Preference changes now apply during the session.

- **MI-2** Use the lightweight indicator renderer so it shares the lazy layout bundle.

- **MI-1** Reuse each active spring on rapid reversals and free it on release.

- **MI-13** Keep exit presence mounted when the last task, expense, cart line or table row is removed. Re-entering records fade back in.

- **MI-4** Extended detail entrances to Connect appointments, Leads, Partner quotations and stand briefs.

- **MI-13** Scoped cart presence to the full summary, including the empty state.

- **Guide** Added isolated replayable comparisons, local review progress and individual checks.

- **MI-9** Rapid navigation retargets from the current slide offset. New steps and reduced-motion switches cancel pending transitions.

- **MI-3** Included filtered public exhibition totals. Counter logic loads when numeric content first enters view.

- **MI-5/6** Stop mouse tracking on any touch input and clear hover state when the pointer leaves the page.

- **MI-10** Cleaned row markup and disabled focus or clicks during exits.

## Verification · 13 December 2026

[Try the examples](http://localhost:3000/docs/microinteractions/index.html) and [open KAPT](http://localhost:3000/). The guide recreates previous behaviour with sample data and saves review progress locally.

- [x] TypeScript, production build and eight formatting tests passed.
- [x] 36 destinations × 4 widths × 2 motion settings = 288 dashboard layout checks with isolated fixtures. Includes keyboard navigation, support drawer, calendar and reference controls.
- [x] Public page and isolated exhibitor/provider quote flows passed at eight widths from 320 to 1920px.
- [x] Guide checked at 320, 390, 820 and 1440px. Tested press and release, counts, desktop pointer motion, sample Undo, dynamic reduced motion, touch emulation and rapid reversals with 24ms of simulated work per frame.
- [ ] Full CPU throttling remains unverified. Chrome crashed then stalled at 4× slowdown. The slow-frame test passed separately.
- [ ] Verify physical low-power and touch devices, screen readers and 200% zoom. Check focus, final counter announcements and the Undo notification.
- [ ] Compare resting screenshots with the pre-motion checkout. Overflow tests do not establish pixel parity. Live Firebase restoration was not tested.

### Reproduce in PowerShell with the dev server running on port 3000

~~~powershell
npm.cmd run lint
npm.cmd run build
node tests/ui-smoke.mjs
node tests/motion-smoke.mjs
node tests/shadcn-smoke.mjs
$env:KAPT_MOTION = 'on'
node tests/shadcn-smoke.mjs
Remove-Item Env:KAPT_MOTION
~~~

### Size and scope

The compressed JS entry grew from 386.75 to 409.38 kB (+22.63 kB against a 20 kB target). Separate Motion feature chunks total about 17.85 kB compressed and load after initial render. Vite configuration and large chunk warnings remain. No new dependency was installed for this phase.

MI-11 stays deferred. MI-13 uses existing account decision restoration only. Permanent deletions remain irreversible. Icon labels use existing tooltip space or a floating label to avoid moving adjacent controls. No new card actions, permissions or persistence were introduced.
