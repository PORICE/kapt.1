# Project memory

## Product intent & audience

- Web app (Vite + React) with Firebase Authentication; users sign in via Google.

## Brand personality & voice

- No explicit brand context yet.

## Visual design & UX direction

- Sign-in UX should degrade gracefully in restricted/preview browsers (e.g., iframe-based previews that block popups).

## Decisions, constraints & rationale

- Auth: Firebase; Google sign-in uses popup with automatic fallback to full-page redirect when popups are blocked (preview browsers block popups).
- Dependency management: project uses a bun lockfile; new packages (e.g., native auth helpers) must be added via bun so they persist in the lockfile.
- Preview domain must be added to Firebase Authentication → Settings → Authorized domains; this is an external, user-managed step.

## Open questions & assumptions

- Assumption: user has access to the Firebase console to add the preview URL as an authorized domain; unresolved until user confirms whether "The requested action is invalid" persists after the redirect fallback.