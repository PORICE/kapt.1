UI/UX, Spacing and Animation Standards: Developer Handbook
Combined from three source videos: (A) "20 Principles of UX and Animation", (B) "Your app isn't ugly, your gaps are random" (spacing rules), and (C) "10 Design tips for better UI/UX". Apply these standards to every screen, component and interaction we build.
How to use this document
• Rules marked MUST come directly from the videos and are non-negotiable.
• Suggested defaults (marked Suggested) are implementation values added to make the rules concrete, such as easing curves and pixel values. They are sensible starting points. Adjust them if the design calls for it, but keep the intent of the rule.
• Several principles appear in more than one video (Fitts's law, Hick's law, Doherty threshold, staging the focus, frequency of use). They are merged below so there is one rule per idea.
• Tip #10 in video C was not revealed in the video (it was gated behind a comment prompt), so it is not included.
Part 1: Spacing system
Core idea: An app does not look ugly because of its colours or fonts. It looks ugly because the gaps between elements are random. Fix the gaps and the whole interface looks designed.
1.1 One scale only
• MUST define a single spacing scale and use only values from it for every margin, padding and gap.
• Scale: 4, 8, 12, 16, 24, 32 (px, or the equivalent in dp/pt on mobile).
• Never use one-off values such as 5, 7, 10, 14, 18 or 22.
• Implement the scale as design tokens (for example space-1 = 4 through space-6 = 32) and ban raw numbers in layout code.
1.2 Group close
• MUST place things that belong together closer to each other than to unrelated things.
• A label and its value sit tight. Sections are separated by a bigger gap.
• Rule of thumb: the gap between groups must be clearly larger than the gap inside a group (at least one step up the scale).
1.3 Three spacing sizes maximum per screen
• MUST use no more than three different spacing values on any single screen.
• Example: 8 inside groups, 16 between related groups, 32 between major sections.
• Fewer sizes create visible rhythm. More sizes read as random.
1.4 Pad big text
• MUST give larger text more breathing room. Headings and large numbers get more padding around them than body text or captions.
• Spacing should scale with type size, not stay constant.
1.5 Snap to 8
• MUST snap layout dimensions and spacing to the 8-point grid wherever possible.
• Interpretation: 8, 16, 24, 32 are the main steps. 4 is reserved for tight internal gaps (icon to label, badge padding). 12 is a half-step used sparingly for compact lists.
• Component heights, image sizes and container paddings should land on multiples of 8.
Spacing acceptance checks
• A designer or developer can list every spacing value used in the codebase and all of them are in the scale.
• On any screen, count the distinct gaps. The number is three or fewer.
• Related items are visibly grouped without needing divider lines.
Part 2: Motion and animation principles
These are the classic animation principles applied to UI. Use them to make interfaces feel physical and responsive, never to decorate.
2.1 Squash and stretch
• Elements compress slightly on impact to show weight (a button pressed, an item dropped into place).
• Suggested: scale to about 0.96 on press, then return with a short spring.
2.2 Anticipation (wind-up)
• Add a small wind-up before a big move. A card dips slightly before it launches. A drawer nudges back before it opens.
• Keep it subtle and fast so it never delays the action.
2.3 Staging the focus
• MUST direct the eye to one thing at a time.
• When a modal, dialog or edit panel opens, dim and blur everything else so the background steps back and the active element is the only thing competing for attention.
• Never let several elements animate or pulse at once.
2.4 Pose to pose
• Define the key states (start, end, and any important middle state) and let the animation system interpolate between them.
• Do not hand-animate every frame. Declare states and transitions.
2.5 Follow-through
• Parts keep moving after the main body stops. A sheet overshoots slightly and settles. A list item settles after the scroll ends.
• Use spring physics or an overshoot curve rather than a hard stop.
2.6 Slow in, slow out (easing)
• MUST NOT use constant (linear) speed for UI movement. Things speed up and slow down.
• Suggested: ease-out for elements entering (for example cubic-bezier(0.2, 0, 0, 1)), ease-in for elements leaving, ease-in-out for moves within the screen.
2.7 Arcs
• Move along curves, not straight lines, for travel across the screen. An item flying to the cart follows an arc.
• Straight-line motion looks mechanical.
2.8 Secondary action
• Add a small flourish that backs up the main action without competing with it. Example: a tiny sparkle or count bump when an item is added to the cart.
• If the secondary action draws more attention than the primary one, remove it.
2.9 Timing
• MUST keep UI transitions under 300ms. Duration sets the feel: shorter feels snappy, longer feels heavy.
• Suggested: 100 to 150ms for small state changes (hover, toggle), 200 to 300ms for larger transitions (modal, page section).
2.10 Exaggerated feedback
• Push feedback slightly past realistic so the moment lands.
• Example: a wrong password gets a clear shake, a red border and a visible error message, not a faint hint.
• Exaggerate the signal, not the duration. It must still fit inside the timing limit.
2.11 Solid drawing (depth and volume)
• Give flat things depth and volume using shadow, layering, lighting and slight perspective. Example: a flat card gets a soft shadow and a subtle tilt on hover.
• Keep lighting direction consistent across the app.
2.12 Appeal
• Overall appeal is the sum of every detail done with care. Check alignment, radii, shadows, icon weights and copy tone on every component before it ships.
Part 3: Interaction laws
3.1 Fitts's law: bigger, closer targets are faster to hit
• MUST make important and frequent targets large and close to where the user's pointer or thumb already is.
• Example: a close button on a dialog should be large and near the content, not tiny and far away in a corner.
• Suggested: minimum touch target 44 x 44 pt (iOS) or 48 x 48 dp (Android).
3.2 Bigger hit areas
• MUST make the clickable or tappable zone larger than the visible element. Pad the hit area with invisible space.
• Small icons and text links get an expanded hit area, but the extra area must not overlap neighbouring targets.
3.3 Hick's law: more choices, slower decisions
• MUST reduce the number of options shown at once.
• Example: a menu with eight actions becomes three primary choices (Share, Export, Delete) with the rest moved behind "More".
• Prioritise by frequency of use and progressively disclose the rest.
3.4 Miller's law: about 7 items at once
• People hold about 7 things in working memory, so chunk information.
• Break long lists, forms and codes into groups (for example split a long form into steps, group a phone number in parts).
• Do not show more than about 7 ungrouped items in a navigation bar or menu.
3.5 Doherty threshold: respond within 400ms
• MUST respond to every user action within 400ms or the product feels slow.
• If the real work takes longer, show immediate feedback (a pressed state, a spinner or a "Saving" state) within that window, and finish with a clear confirmation.
• Prefer optimistic UI for fast-feeling actions. Example: when the user taps Like, fill the heart and update the count instantly, then sync with the server in the background. Revert with an error message only if the request fails.
3.6 Postel's law: accept messy input, give back clean output
• Be liberal in what you accept and strict in what you return.
• Accept phone numbers, dates, names and postcodes with extra spaces, different casing, dashes or country-code variations.
• Normalise internally and display in one clean, consistent format.
3.7 Jakob's law: people expect your app to work like the others
• Use familiar layouts and patterns. Logo top-left, cart top-right, standard icons for search, share and settings, standard gestures for back and refresh.
• Do not reinvent common patterns. Be creative in brand and content, not in basic navigation.
3.8 Frequency of use: the more it's used, the less it should animate
• MUST keep high-frequency actions fast and nearly static. A command menu, dropdown or keyboard-driven list that is used all day should open instantly with no entrance animation.
• Rich animation is for rare, important or first-time moments (onboarding, success, empty states).
Part 4: Micro-interaction recipes
These are the six concrete patterns from video C, plus how the shared principles above apply. Each includes the before and after behaviour.
4.1 Pulse to confirm success
• Before: the button instantly swaps to "Saved".
• After: the button changes to "Saved", the check icon draws in, and the button gives a single subtle pulse or ring.
• One pulse only. It confirms success without drawing attention for long. Stay inside the 300ms guideline.
4.2 Expand the same element (shared layout)
• Before: tapping a card hard-swaps to a disconnected detail screen.
• After: the card itself grows into the detail view, with the image and title morphing between positions.
• Implement with shared-element or shared-layout transitions (for example layoutId in Framer Motion, View Transitions API on web, matched geometry effect in SwiftUI, shared element transitions in Android).
• The user should always be able to see that the detail is the same object that was tapped.
4.3 Crossfade icons with scale and blur
• Before: an icon hard-swaps to another (copy icon to check icon).
• After: the old icon fades out while slightly shrinking and blurring, and the new icon fades in while scaling up from slightly smaller and unblurring.
• Suggested: scale between about 0.6 and 1, blur between about 4px and 0, duration 150 to 200ms.
4.4 Rubber-band past the edge
• Before: scrolling or dragging hits a hard stop at the boundary.
• After: content can be pulled slightly past the boundary with resistance, then springs back when released.
• Use spring physics. Apply resistance so the further it is pulled, the harder it gets.
4.5 Reveal with masks
• Before: images and content simply fade in.
• After: content is revealed by an animated mask (clip-path wipe, expanding circle or sliding edge), so it feels like it is being uncovered rather than faded.
• Use masks for hero images, section entrances and transitions. Keep it fast and respect reduced-motion settings.
4.6 Stage the focus (dim everything else)
• Before: a rename dialog opens on top of a busy screen and competes with the background.
• After: the background dims and blurs and the dialog becomes the clear focal point.
• See Part 2.3. Dismiss on tap of the dimmed area where it is safe to do so.
4.7 Quick reference for the other video C tips
• Fitts's law: big, close targets are faster to hit (Part 3.1).
• Hick's law: fewer choices, faster decisions (Part 3.3).
• Doherty threshold: respond in under 400ms (Part 3.5).
• The more it's used, the less it should animate (Part 3.8).
Part 5: Which rule wins when they conflict
1.  Speed beats beauty. If a rich animation would push a response past 400ms, or a high-frequency action past 300ms, simplify or remove the animation. Doherty threshold, timing and frequency of use outrank decorative motion.
2.  One focus at a time. If two animations compete, keep the one tied to the user's current action and remove the other.
3.  Familiar beats novel. Follow Jakob's law for navigation and standard controls. Spend creativity on content and brand.
4.  Spacing scale beats pixel-perfect eyeballing. If a design mock uses an off-scale value, snap it to the nearest scale value unless the designer confirms it is intentional.
5.  Accessibility beats motion. Respect the user's reduced-motion setting. Replace movement with simple fades or instant changes, and never rely on animation alone to convey information.
Part 6: Definition of done (QA checklist)
Spacing
[ ] All margins, paddings and gaps come from the scale: 4, 8, 12, 16, 24, 32.
[ ] No more than three distinct spacing values per screen.
[ ] Related items are grouped closely, unrelated groups are clearly separated.
[ ] Large text has proportionally more padding.
[ ] Dimensions snap to the 8-point grid.
Motion
[ ] No UI transition exceeds 300ms.
[ ] No linear easing on UI movement.
[ ] Only one thing animates for attention at a time.
[ ] Success states give a single pulse or equivalent confirmation.
[ ] Icon swaps crossfade with scale and blur, not hard swaps.
[ ] Scroll and drag boundaries rubber-band and spring back.
[ ] Modals dim and blur the background.
[ ] Card-to-detail transitions reuse the same element.
[ ] Reduced-motion setting is respected.
Interaction
[ ] Every action responds visibly within 400ms.
[ ] Frequent actions use optimistic UI and sync in the background.
[ ] Every button, link and icon has a hit area larger than its visual size.
[ ] Primary targets are large and close to the user's thumb or pointer.
[ ] Menus show about three primary choices, with the rest behind "More".
[ ] No screen shows a long, ungrouped list of choices (about 7 maximum before chunking).
[ ] Input fields accept messy formats and display clean, normalised output.
[ ] Navigation and common controls follow platform conventions.
[ ] High-frequency interactions (menus, dropdowns, command palettes) open instantly.
Part 7: Notes for the developer
• Build the spacing scale and motion values (durations, easing curves, spring settings) as shared design tokens so every screen uses the same values.
• Create a small set of reusable animation components: pulse-confirm button, shared-element card, icon crossfade, rubber-band container, mask reveal, focus overlay.
• Review each new screen against Part 6 before marking it complete.
• If any rule conflicts with a design mock, raise it with the designer using Part 5 as the tiebreaker.