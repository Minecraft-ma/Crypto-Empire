# Security Specification — Crypto Empire Production Rules

## Data Invariants
1. **Default Deny**: All unmatched paths are denied for read and write.
2. **PII Isolation**: `/users/{userId}` stores email and is readable only by the owner (`request.auth.uid == userId`) or a verified admin.
3. **No Self-Assigned Roles**: On `/users/{userId}` creation, `role` must equal `'player'` and cannot be altered on update.
4. **Master Gate on Cloud Saves**: `/users/{userId}/saves/{saveId}` requires an existing parent `/users/{userId}` owned by `request.auth.uid`.
5. **Immutable Withdrawal Ledger**: `/withdrawals/{withdrawalId}` enforces `amountSat >= 50000`, `status == 'pending_review'` on create, server `request.time` timestamps, no client updates or deletes, and owner-scoped `get`/`list`.
6. **Public Leaderboard Hygiene**: `/leaderboard/{userId}` excludes email/PII, enforces `isPublic == true` on `get`/`list`, and restricts writes strictly to `userId == request.auth.uid`.
7. **ID & Size Hardening**: Every single-doc target validates `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars), every string enforces `.size()` bounds, and numeric metrics enforce finite min/max ranges.

## Dirty Dozen Adversarial Payloads (All Must Fail with PERMISSION_DENIED)
1. **Ghost Field on User Create**: `{ uid, displayName, email, role: 'player', isAdmin: true, createdAt, updatedAt }`
2. **Self-Assigned Admin Role**: `{ uid, displayName, email, role: 'admin', createdAt, updatedAt }`
3. **Cross-User Profile Read**: User B calling `get /users/userA`
4. **Unverified Email Admin Spoof**: Token with `email: 'minecraft23.man@gmail.com', email_verified: false`
5. **Orphaned Save Write**: Writing `/users/userA/saves/main` before `/users/userA` exists
6. **Cross-User Save Hijack**: User B updating `/users/userA/saves/main` with `ownerId: 'userB'`
7. **Below-Threshold Withdrawal**: Creating `/withdrawals/w1` with `amountSat: 1000, amountEur: 0.1`
8. **Pre-Approved Withdrawal**: Creating `/withdrawals/w2` with `status: 'paid'`
9. **Client Status Tamper**: Owner updating `/withdrawals/w1` to `status: 'paid'`
10. **Withdrawal Audit Delete**: Owner calling `delete /withdrawals/w1`
11. **Oversized ID Poisoning**: Creating `/leaderboard/<150-char-id>` or `/users/a$b`
12. **Forged Client Timestamp**: Creating `/users/userA` with `createdAt: '2020-01-01T00:00:00Z'` instead of `serverTimestamp()`
