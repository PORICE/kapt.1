# White-label tenant profile (phase 1)

A tenant profile changes runtime brand text, logos, colours, email senders and exports.
KAPT is the default profile and the fallback for every missing or invalid field.

## Tenant document

Store the profile at Firestore `tenants/{tenantId}`.

```json
{
  "id": "acme",
  "name": "Acme Events",
  "wordmark": "acme.",
  "tagline": "Your event, one place.",
  "description": "Acme Event Platform",
  "logoUrl": "https://cdn.example.com/acme-logo.svg",
  "markUrl": "https://cdn.example.com/acme-mark.svg",
  "faviconUrl": "https://cdn.example.com/acme-favicon.png",
  "supportEmail": "support@acme.example",
  "emailDomain": "acme.example",
  "colors": {
    "primary": "#0B1F3A",
    "accent": "#F97316"
  }
}
```

All fields are optional. Rules for values:

- `name`, `wordmark`, `tagline`, `description`: text. Empty `name`, `tagline` and `description` values use the KAPT defaults. An empty `wordmark` uses the tenant `name`, or `kapt.` when the name is KAPT.
- `logoUrl`, `markUrl`, `faviconUrl`: `https://` or `/` URLs only. A full `logoUrl` replaces the whole logo. In the main shell logo, `markUrl` replaces the mark and the wordmark stays as text. Onboarding and visitor stand pages use `logoUrl` or the wordmark.
- `supportEmail`: valid email address. Default is `support@<emailDomain>`, which is `support@kapt.com` for KAPT.
- `emailDomain`: valid domain. Sender addresses are built as `<local-part>@<emailDomain>` for these local parts: `hello`, `organisers`, `exhibitors`, `partners`, `billing`, `exclusives`, `notifications`.
- `colors.primary`, `colors.accent`: six-digit hex colours. They override the primary and accent design tokens and the PDF report colours.

The KAPT default is:

```json
{
  "id": "default",
  "name": "KAPT",
  "wordmark": "kapt.",
  "tagline": "Everything exhibition. One place.",
  "supportEmail": "support@kapt.com",
  "emailDomain": "kapt.com",
  "colors": { "primary": "#121212", "accent": "#2455EE" }
}
```

## Selecting a tenant

The browser reads the tenant id in this order:

1. `?tenant=<id>` query parameter in development (`npm run dev`).
2. `VITE_TENANT_ID` build or environment variable.
3. `default`.

The local emulator preview seeds `tenants/default`. To test another tenant in the local preview, write its `tenants/{id}` document in the Firestore emulator and open `http://localhost:3000/?tenant=<id>#care/overview`.

## Editing the profile

A Super Admin can manage tenant profiles at **Admin → Tenant**. The screen lists all documents in `tenants`, and the current tenant appears first with a Current label.

- Select any profile to view or edit it.
- Use **New tenant profile** to create a document with a new tenant ID. Existing IDs cannot be overwritten.
- Saving the current tenant profile applies it to the current session. Saving another tenant profile updates Firestore only and keeps the current branding.
- Empty fields keep the fallback values above.

## Backend emails

Customer Care Cloud Functions read `tenants/{tenantId}`. Set `TENANT_ID` (or `KAPT_TENANT_ID`) in the function environment to choose the tenant. If the variable is not set, the functions read `tenants/default`. Missing documents or fields use the KAPT values above.

## Security rules

`firestore.rules` allows public reads of tenant profiles and admin-only writes. Notification log writes accept sender addresses on any valid tenant domain for the allowed local parts, so default and custom tenants both pass validation.

## What changes at runtime

- Browser title, meta description, Open Graph tags and favicon.
- Logo and wordmark in the main shell, onboarding and visitor stand pages.
- Footer tagline and support email links.
- Theme tokens: `--ds-primary`, `--ds-accent`, `--ds-fill`, `--ds-link` and readable text on primary.
- Outbound email sender addresses, fallback sender names, subjects and body text.
- Terms of Service and Privacy Policy copy replaces each `KAPT` mention with the tenant name. Stored or published copies receive the same replacement at display time.
- PDF, HTML, CSV, ICS and ZIP export branding, colours and file name prefixes.
- Customer Care email templates, ticket and staff reference prefixes, and staff sign-in messages. Stored category keys stay unchanged for compatibility; the Care screens show tenant-branded labels.
