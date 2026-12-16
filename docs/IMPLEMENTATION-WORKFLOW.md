# KAPT improvement implementation guide

Use this workflow to take an individual improvement from the tracker through implementation, verification, and handoff. Start with the shared standards when continuing the current rollout. Use the [developer handoff](DEVELOPER-HANDOFF.md) to find the affected page and role, and the [UI handbook](UI-HANDBOOK.md) to check the existing interface requirements.

## 1. Choose one tracker item

1. Open [IMPROVEMENTS.md](IMPROVEMENTS.md) or the [localhost tracker](http://localhost:3000/docs/improvements.html). Find the item by ID. Shared standards use IDs such as `SH03-10`.
2. Read the row and its change history. An item marked **In progress** may already work on some screens. Start with the gap named in the latest evidence.
3. Identify the role, page, normal entry point, and any event or workspace prerequisites. State what will demonstrate success. Include a negative case when relevant, such as a failed save, a cancelled action, or an out-of-scope record.
4. Set the row to **In progress** when you start work. Keep its ID and title. If one change advances several standards, update each affected row separately with the evidence that applies to it.

## 2. Capture the baseline

From the repository root, run the development server and open [localhost:3000](http://localhost:3000/). Keep the hostname as `localhost` for Google sign-in.

```powershell
npm run dev
```

Reproduce the issue through the normal page or dashboard. Record the branch or commit, role, route, relevant fixture records, and exact steps. Capture the **before** state before editing. If behaviour already passes, document how you verified it and mark the row **Verified** with “Already present.”

Use the [Playwright workspace fixture](../tests/workspace-fixture.mjs) for repeatable dashboard comparisons. It compiles the app against sample authentication and a mocked Firestore store. Its role-specific paths, such as `/exhibitor`, belong to the test harness. Live dashboard tabs use the role and hash routes in the [developer handoff](DEVELOPER-HANDOFF.md). The fixture bundle approach used in [Connect phone checks](../tests/connect-phone.mjs) and [Marketplace audit checks](../tests/listing-audit.mjs) is a starting point for another test.

## 3. Implement and update the row

Use the existing components and services. Keep unrelated changes out of the patch. For a shared component change, check its current callers before editing it. Review Part 6 of the [UI handbook](UI-HANDBOOK.md) for spacing, motion, and interaction checks.

For writes that belong together, such as a status update and its audit entry, verify the intended behaviour if a write fails, or if another user changes the same record. Use the existing access checks and Firestore rules. Record the environment used for verification. Simulated browser checks can establish what the UI does with sample records. Claims about deployed rules, email delivery, or cross-account persistence require a separate authorised integration check.

Update the tracker immediately after each implementation. Use the following statuses consistently.

| Status | When to use it | What to record |
| --- | --- | --- |
| To check | Behaviour has yet to be assessed | Existing tracker item and its scope |
| Proposed | An addition from the handoff brief | Proposed scope |
| In progress | Work has started or applies to only part of the standard | What changed, what was checked, and the remaining gap |
| Implemented | Code covers the agreed scope and verification is pending | Date and file or commit reference |
| Verified | The result passed a test or documented reproduction | Date, test or steps, exact outcome, and test environment |
| Blocked | A concrete dependency prevents further work | What is blocked, why, and what would unblock it |

Add a dated entry under **Change history** for each implementation and verification. Edit the existing row in place and keep the history above it. The browser viewer pulls from the Markdown on refresh. Keep credentials, real customer data, and private text out of both the tracker and screenshots.

## 4. Verify and publish the comparison

Run the build before browser checks that load CSS from `dist/assets`.

```powershell
npm run lint
npm run build
node tests/ui-standards.mjs
node tests/ui-standards-browser.mjs
node tests/standards-flows.mjs
npm run test:dashboards
git diff --check
```

Run the focused test for the changed flow as well. Compare the same fixture records, route, scroll position, theme, and viewport on both sides. The recent galleries use desktop light, desktop dark, and mobile views where useful. Check what actually changed, such as keyboard focus, the selected record, the audit value, or the result after a retry. For behaviour that a static image cannot show, pair the images with reproduction steps or a browser assertion.

Put local comparison pages under `build/<feature>/` with clear **Before** and **After** labels. A common layout uses `index.html`, `before/`, and `after/`. Open the finished gallery through localhost and confirm the link and images load. Add its link to the tracker. The `build/` folder is ignored by Git, so the gallery will only be available on the machine where it was generated. For a handoff to a fresh checkout, include the baseline and updated commits or snapshots, the fixture and reproduction steps, and any explicitly shared comparison artifacts.

## 5. Report the result

For each group of completed changes, give the developer or reviewer:

- The IDs verified, the total verified out of 96 shared standards, and the remaining count. Partial items stay open.
- A plain-language description of the old behaviour, the new behaviour, and how to reproduce the difference.
- The live localhost comparison and the tracker link.
- The tests run, their outcome, and any remaining checks that require a different environment.

Review the diff and include source, relevant tests, and tracker edits together when asked to commit and push. Check the target remote and branch and confirm the push result. Existing local previews can stay open for review.

## Worked example

**SH03-10 · Unsaved team notes.** In Exhibitor → Checklist, edit a note, then open Budget. The baseline allowed navigation away without asking. The updated flow offers **Keep editing** and **Discard edits**. The browser test also checks direct hash changes, workspace switching, and navigation after saving. It uses simulated Firebase data. [Browser test](../tests/notes-navigation.mjs) · [Local before and after](http://localhost:3000/build/notes-navigation/index.html#0/mobile)

A tracker entry for this check should name the editor and covered paths. If work on another editor is still open, record that scope separately on the applicable tracker row.
