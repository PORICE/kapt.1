# KAPT MODULE-MATRIX

ADAPTIVE EXHIBITION LIFECYCLE

## 7.1 Three official modules

| Module | Stage | Primary purpose |
|---|---|---|
| **Prepare** | Before exhibition | Planning and procurement |
| **Live** | During exhibition | Exhibition activity |
| **Results** | After exhibition | Performance and reporting |

```mermaid
flowchart TD
    A["Prepare"] --> B["Exhibition opens"]
    B --> C["Live"]
    C --> D["Exhibition closes"]
    D --> E["Results"]
    E --> F["Access expires"]
    F --> G["Workspace archived"]
```

The dashboard should automatically adapt to the exhibition lifecycle.

Each exhibition has its own independent lifecycle.

## 7.2 Phase-specific visual identity

| Element | Prepare | Live | Results |
|---|---|---|---|
| Accent | Electric blue | Emerald green | Royal violet |
| Status | Upcoming | Live | Completed |
| Main indicator | Countdown | Live statistics | Performance |
| Primary action | Continue setup | Capture lead | Review results |

Maintain the same light Liquid Glass foundation throughout.

## 7.3 Current and future visibility

Past modules should disappear from primary navigation.

| Situation | Prepare | Live | Results |
|---|---|---|---|
| Before exhibition | Active if licensed | Upcoming | Upcoming |
| During exhibition | Hidden | Active if licensed | Upcoming |
| After exhibition | Hidden | Hidden | Active if licensed |
| Expired workspace | Hidden | Hidden | Hidden |

Show eligible future purchases discreetly through license summary cards.

Do not clutter navigation with locked modules.

Preserve relevant historical records within current authorized pages.

## 7.4 Transition behavior

When the exhibition officially begins, display a brief personalized transition.

> **Welcome to exhibition day, Bennie.**
>
> Your stand is now live.

When the exhibition ends:

> **That's a wrap, Bennie!**
>
> Your exhibition results are ready.

Smoothly update the navigation, widgets, actions and relevant information.

Use the exhibition's official timezone and authoritative backend time.

Support postponements, extensions and authorized schedule overrides.

---

OFFICIAL PRICING AND LICENSING

## 8.1 Revised pricing

Replace conflicting standard legacy pricing with the following.

| Package | Access | Price |
|---|---|---:|
| Prepare | Four months before exhibition | $40 |
| Live | Minimum seven days | $40 |
| Results | One month after exhibition | $40 |
| Prepare + Live | Combined | $80 |
| Prepare + Results | Combined | $80 |
| Live + Results | Combined | $80 |
| **Complete Experience** | **All three modules** | **$100** |

The Complete Experience costs exactly $100 when all three modules are purchased together.

Standard value: $120.

Customer saving: $20.

Discount: approximately 16.67%.

### Pricing presentation

Use attractive selectable pricing cards.

#### Prepare

**$40**

- Four months of preparation.
- Stand management.
- Marketplace.
- Budget planning.

#### Live

**$40**

- Lead collection.
- Stand QR code.
- Live statistics.
- Meetings.

#### Results

**$40**

- One month of access.
- Reports.
- Follow-ups.
- Complete exports.

#### Complete Experience

**$100 · Best Value**

- All three modules.
- Automatic transitions.
- Full exhibition journey.
- Save $20.

The complete package should receive subtle premium visual emphasis.

## 8.2 Commercial rules

- One module costs $40.
- Two modules cost $80.
- Three modules purchased together cost $100.
- Never charge twice for the same entitlement.
- Do not sell expired modules.
- Do not show Prepare as an available purchase after opening.
- Show exact access dates before payment.
- Preserve previously paid licenses and agreements.
- Maintain transaction history.
- Keep pricing centrally configurable.
- Preserve agreed commercial contracts.
- Keep organizer bulk pricing separately configurable.

## 8.3 Access duration

### Prepare

Begins four calendar months before exhibition opening and ends when the exhibition begins.

Late purchases receive the remaining preparation period.

### Live

Provides a minimum seven-day access period covering the official exhibition.

For shorter exhibitions, provide the remaining access for reviewing existing leads and operational information.

Live exhibition capture should close with the exhibition unless officially extended.

### Results

Begins immediately after exhibition closure.

Remains available for one calendar month.

This replaces the earlier five-day access arrangement.

When Live review access overlaps Results, Results becomes the primary interface for licensed users.

---

src/platform/access.ts · new retail quote in USD cents only. Minimum Live review ends seven elapsed days from official opening or on closure if later. Results takes priority. Sales confirmation, contracts, tax and adjustments are not migrated. Schedule input uses authoritative instants with an IANA zone. Blank or invalid schedules must not grant access.

Legacy licenceBatches in firestore.rules require blocks of 50 at $100 and let organisers change assignedCount. This cannot be the authority for new inventory. Separate verified, server-created allocations are required. No automatic conversion of existing agreements.

Internal issueLicenses only accepts verified server auth, a server-approved moduleAllocations document linked to an exhibition and transaction, and a request ID. It increments generated, creates issuances/{requestId}, and creates one moduleLicenses/{fingerprint} per package with a masked suffix. All new paths are default-denied to clients. No production entry point. Do not expose before delivery recovery, authoritative schedule checks and payment reconciliation.

Inventory counts activated as assigned. Suspended, revoked and unknown states do not release capacity. Reads project status and ownership only. Reconciliation raises an error when the issuance count differs from the recorded total.
