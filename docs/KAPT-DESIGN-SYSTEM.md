# KAPT DESIGN-SYSTEM

GLOBAL DESIGN SYSTEM

## 5.1 Design philosophy

KAPT should look simple, exceptionally polished and aesthetically pleasing.

I prefer an interface that communicates through carefully designed cards, visual indicators, icons, progress and meaningful numbers.

Avoid dashboards filled with paragraphs, unnecessary descriptions and excessive tables.

**A well-designed card should communicate information that would otherwise require several lines of text.**

The interface should feel spacious, confident and intentional.

Every component must justify its presence.

---

## 5.2 Card-first dashboard architecture

Create a reusable card component system that can be used throughout every dashboard.

### Card types

| Card | Purpose |
|---|---|
| Hero card | Primary exhibition information |
| Statistic card | Important numerical information |
| Progress card | Completion and preparation |
| Action card | Important user action |
| Countdown card | Time remaining |
| Financial card | Budget and expenditure |
| Activity card | Recent updates |
| Meeting card | Next appointment |
| Status card | Current operational status |
| Product card | Marketplace item |
| License card | Module and access information |
| Download card | Document availability |
| Achievement card | Exhibition results |
| Alert card | Important issue requiring action |
| Empty-state card | Guidance when information is unavailable |

Do not create completely different card designs for every page.

Build a consistent reusable system with controlled variations.

## 5.3 Anatomy of a good card

Each card should normally contain:

- A small meaningful icon.
- A short title.
- One dominant piece of information.
- A supporting visual indicator.
- A short contextual label where necessary.
- A clear interaction.

### Example — Lead card

> **Total Leads**
>
> # 284
>
> 🟢 46 today  
> View leads →

### Example — Preparation card

> **Exhibition readiness**
>
> # 78%
>
> 12 of 15 tasks completed  
> Continue preparation →

### Example — Financial card

> **Remaining budget**
>
> # $3,450
>
> $6,550 of $10,000 spent  
> View finances →

### Example — Meeting card

> **Next meeting**
>
> # 2:30 PM
>
> Swissport · Stand B24  
> In 18 minutes

Use actual interface elements, progress rings, avatars, subtle graphs and icons to communicate these summaries visually.

These examples illustrate information hierarchy. Do not simply reproduce them as plain text blocks.

---

## 5.4 Reduce unnecessary text

Follow these rules throughout KAPT.

- Keep card titles short.
- Use concise labels.
- Avoid repetitive explanations.
- Avoid introductory paragraphs on every page.
- Use icons where their meaning is familiar.
- Use tooltips for additional explanations.
- Use progressive disclosure for detailed information.
- Use numbers prominently.
- Use visual indicators for progress.
- Use meaningful empty states.
- Use understandable language.
- Avoid unnecessary technical terminology.
- Give important actions clear text labels.

For example:

| Avoid | Preferred |
|---|---|
| Total number of leads collected during this exhibition | Total Leads |
| Click here to view your scheduled appointments | Meetings |
| The total amount of your allocated budget remaining | Remaining Budget |
| Download all your exhibition-related documents | Download Everything |
| Manage the members of your exhibition team | Team |
| Your license is currently active | Active |

Keep additional explanations available when users genuinely need them.

---

## 5.5 Desktop dashboard layout

Use a flexible, asymmetrical card grid.

Consider a 12-column desktop layout with responsive card spans.

### Recommended information hierarchy

**First row**

- Personalized greeting.
- Exhibition selector.
- Current phase.
- Important primary action.

**Second row**

- One large hero card.
- Two or three supporting statistic cards.

**Third row**

- Progress or performance card.
- Upcoming meeting.
- Important outstanding actions.

**Fourth row**

- Recent activity.
- Relevant recommendations.
- Secondary information.

Ensure the most important information is visible without scrolling on common laptop displays.

Do not force every statistic onto the first screen.

Avoid excessive symmetry where it creates a repetitive grid of identical boxes.

Use larger cards for high-priority information and smaller cards for supporting information.

---

## 5.6 Liquid Glass visual specifications

Maintain the existing light-only Liquid Glass direction.

### Visual requirements

- Beautiful soft-white background.
- Subtle atmospheric gradients.
- Translucent surfaces.
- Refined glass borders.
- Soft shadows.
- Controlled reflections.
- Gentle depth.
- Consistent corner radii.
- Premium typography.
- Generous spacing.
- Smooth transitions.
- Beautiful interactive states.

### Suggested design tokens

| Property | Recommended range |
|---|---|
| Small radius | 10–12px |
| Standard card radius | 18–24px |
| Hero card radius | 24–32px |
| Card padding | 18–28px |
| Grid gaps | 16–24px |
| Body typography | 14–16px |
| Card headings | 15–18px |
| Important statistics | 28–44px |
| Page headings | 26–34px |
| Standard animation | 180–300ms |

Adapt these measurements to the existing design system.

Use one consistent typography family and a coherent icon library.

Do not mix unrelated visual styles.

Blue action buttons must always have readable white text.

Ensure adequate contrast, keyboard accessibility and visible focus states.

---

## Binding direction · DS2 only

Use the existing Design System 2 components, motion and styling for all new work. This replaces the proposed separate glass and phase palettes. Extend existing examples with data props and keep example defaults. No additional UI component library or independent animation definitions.

Keep Snapshot default proportions in Overview. Bind the existing activity chart and accordion to scenario values for developer previews. The underlying component must not require demo records in the actual dashboard.
