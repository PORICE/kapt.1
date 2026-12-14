# Phase 1 Cleanup Tracker — Exhibitor Workspace

This tracker records the before-and-after content simplification and bug fixes across all **9 remaining Exhibitor pages**, preserving the existing card design, colour palette, typography, microinteractions, and black floating sidebar (`aside.kapt-dock`).

---

## 1. Checklist (`ExhibitorPlanWorkspace.tsx` — Tasks Tab)
- **Before:** Repeated the page-level Checklist heading/subtitle inside `CardHeader`, mixed open and completed tasks together in one list, and kept completed tasks expanded by default.
- **After:** Removed the repeated `CardHeader` heading/subtitle; replaced it with a compact live status summary (`X outstanding · Y completed`), sorted outstanding tasks to the top, and collapsed completed tasks behind an accessible disclosure toggle button (`Completed (Y)`, collapsed by default).

## 2. Budget (`ExhibitorPlanWorkspace.tsx` — Budget Tab & `DataViz.tsx`)
- **Before:** Rendered a separate second `SurfaceCard` solely for `Remaining planned budget`, `Actual paid to date`, and the inline budget limit form right next to the `HatchedBreakdownCard` expenditure widget.
- **After:** Extended `HatchedBreakdownCard` with an optional `footer` slot and consolidated `Remaining planned budget`, `Actual paid to date`, and the `Edit budget limit` toggle directly into the expenditure widget while preserving the interactive expense ledger and Add Expense form.

## 3. Team (`ExhibitorPlanWorkspace.tsx` — Team Tab)
- **Before:** Rendered a permanent 5/7 column split with the team member invitation form always visible on screen.
- **After:** Elevated `Assigned company team` to full width and moved the invitation form behind an **Invite member** toggle button in `CardHeader` (auto-collapsing after a team member is invited).

## 4. Documents (`ExhibitorPlanWorkspace.tsx` — Documents Tab)
- **Before:** Rendered a permanent 5/7 column split with the document upload form taking equal priority alongside submitted documents.
- **After:** Promoted `Documents & stand design approvals` (with status badges and approval controls) to full width and moved the upload/registration form behind an **Add document** toggle button in `CardHeader` (auto-collapsing after submission).

## 5. Exclusives (`ExclusivesStore.tsx` & `tests/exclusives-smoke.mjs`)
- **Before:** Included a redundant `Rental packages` ghost shortcut button directly above the `Rental packages` showcase section, and duplicated top-level categories (`Hotels`, `Transport`, `Exhibition hostesses`, `Experiences`) in both the shortcut pill bar and `#service-category-filter`.
- **After:** Removed the redundant `Rental packages` shortcut button (updated `exclusives-smoke.mjs` to use the `View all Rental packages` link) and scoped `#service-category-filter` contextually (`All sub-categories` / `All equipment types` / `All service types`) so no categories overlap with the top filter pills.

## 6. Stand Builders (`StandMarketplacePanel.tsx`)
- **Before:** Always kept the `Submit stand design brief (RFQ)` form open in a permanent 5/7 column split even after briefs and builder quotes existed, and contained directional copy (`"Publish a brief on the left..."`).
- **After:** Placed **Confirmed stand construction projects** and **Your stand briefs & quotation comparisons** at full width; auto-collapses the RFQ form behind a **New stand brief** button once at least one brief exists (remains open by default only when `briefs.length === 0`); replaced directional copy with `"Publish a stand brief above to request quotes."`.

## 7. Connect (`ExhibitorConnectPanel.tsx`)
- **Before:** Duplicated static booking configuration (`Public booking & QR` status, daily limit, buffer, `Meeting location`, and `Reps`) in the top 4-card KPI strip alongside the Stand QR widget, and used directional empty-state copy (`"...from the left panel."`).
- **After:** Simplified the top strip to the 2 live meeting counters (`Upcoming meetings` and `Checked in & completed`), moved the live visitor booking status badge, meeting location, slot rules, and assigned reps inside the Stand QR card, and updated empty-state copy to `"Share your booking link or use Add meeting to schedule a stand appointment."`.

## 8. Leads (`ExhibitorLeadsPanel.tsx`)
- **Before:** Displayed a 4-card KPI strip repeating the exact totals, hot counts, QR/booking counts, and pipeline values shown immediately below in `DotMatrixActivityChart` and `HatchedBreakdownCard`; rendered empty charts when 0 leads existed; and **Export CSV** exported *all* `leads` when active filters returned 0 rows.
- **After:** Removed the overlapping 4-card KPI strip so `Lead capture mix` and `Qualification pipeline` serve as the single non-redundant analytics summary; hid both analytics charts when `leads.length === 0`; and fixed **Export CSV** to disable when `filteredLeads.length === 0` and export strictly `filteredLeads`.

## 9. Reports (`ExhibitorReportsPanel.tsx`)
- **Before:** Rendered two separate ZIP download actions (`Download ZIP archive` in the top banner and `Full consolidated ZIP bundle` in the right card), scattered `Branded report` in the top banner instead of with downloads, and rendered zero-value dummy charts (`Day 1: 0`, `0.0%`) when 0 leads existed.
- **After:** Kept `Print / PDF` in the top banner, consolidated all downloadable artefacts (**Branded performance report (HTML)**, **Leads CSV**, **Appointments CSV**, **Expenses CSV**, and the single **Full consolidated ZIP bundle**) into **Exports & downloads**, and replaced meaningless zero-value charts with a clean empty state until leads are recorded.
