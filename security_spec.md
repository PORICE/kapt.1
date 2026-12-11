# KAPT Phase 1 Security Specification

## 1. Data Invariants
1. **No Self-Assigned Admin or Verification**: A user creating `/users/{userId}` cannot set `role: 'super_admin'` or `verificationStatus: 'verified'` unless they pass `isAdmin()`.
2. **PII Isolation**: Email, phone, and address fields live exclusively in `/users/{userId}/private/{docId}` and are readable only by `request.auth.uid == userId` or `isAdmin()`.
3. **Exhibition Partnership Integrity**: Only `isAdmin()` may set or modify `partnershipVerified: true` or transition an exhibition out of `Pending verification` / `Draft` into public verified states (except organiser creating as `Draft` or `Pending verification`, or admin seeding).
4. **Multi-Tenant Workspace Isolation**: Exhibitor workspaces (`/workspaces/{workspaceId}`) are readable only by their `ownerUid`, the exhibition's `organiserUid`, or `isAdmin()`. An exhibitor workspace cannot reference a non-existent exhibition (`exists(/databases/.../exhibitions/$(exhibitionId))`).
5. **Immutable Audit Trail**: `/auditLogs/{logId}` is append-only; updates and deletes are unconditionally denied (`false`), and `actorUid` must equal `request.auth.uid` with `createdAt == request.time`.
6. **Public Calendar Boundary**: Unauthenticated visitors may list/read published exhibitions (`Upcoming`, `Preparing`, `Live`, `Reporting`), never `Draft` or `Pending verification` events owned by other users.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Privilege Escalation (User Create)**: Non-admin creates `/users/{uid}` with `role: "super_admin"`.
2. **Self-Verification (User Update)**: Non-admin updates `/users/{uid}` with `verificationStatus: "verified"`.
3. **Shadow Ghost Field**: User creates `/organisations/{orgId}` with an undeclared key `isEnterprise: true`.
4. **Cross-User PII Read**: Authenticated User B attempts `get` on `/users/userA/private/contact`.
5. **Unverified Email Spoof**: Caller with `email == "bensonporice@gmail.com"` and `email_verified == false` attempts admin write.
6. **ID Poisoning**: User attempts `setDoc` on `/exhibitions/${'a'.repeat(300)}` (> 128 chars or invalid regex).
7. **Orphaned Workspace**: User creates `/workspaces/ws1` referencing `exhibitionId: "nonexistent_event"`.
8. **Partnership Spoofing (Organiser)**: Organiser creates `/exhibitions/ex1` with `partnershipVerified: true`.
9. **Draft Scraping (List Query)**: Unauthenticated caller runs `getDocs(collection(db, 'exhibitions'))` without filtering to published statuses.
10. **Immutable Owner Tampering**: User updates `/workspaces/ws1` attempting to reassign `ownerUid` to another UID.
11. **Timestamp Forgery**: User creates `/exhibitions/ex1` with client-supplied `createdAt` not equal to `request.time`.
12. **Audit Log Erasure**: Any user (even admin) attempts `deleteDoc` or `updateDoc` on `/auditLogs/log1`.
