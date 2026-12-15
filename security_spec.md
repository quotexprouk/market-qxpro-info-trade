# Firestore Security Spec

## Data Invariants
1. `/leaderboardEntries/{entryId}` stores only non-PII public leaderboard display fields (`ownerUid`, `accountUid`, `displayName`, `country`, `profitBalance`, `lossBalance`, `netProfit`, `position`, optional `avatarUrl`, `isPublic`, `updatedAt`). No emails, phone numbers, addresses, or license keys are ever persisted in this collection.
2. Only verified authenticated users (`request.auth != null && request.auth.token.email_verified == true`) can create, update, or delete their own document where `entryId == request.auth.uid` and `ownerUid == request.auth.uid`.
3. Every write enforces strict schema keys (`hasAll` + `hasOnly`), bounded numeric ranges, string size caps, `isValidId(entryId)`, and server timestamp (`updatedAt == request.time`).
4. Public reads (`get`, `list`) are allowed strictly on records where `resource.data.isPublic == true`.

## Red Team Payloads Covered
- Unauthenticated `create` / `update` / `delete`: Rejected by `isVerifiedUser()`.
- Unverified email token (`email_verified: false`): Rejected by `isVerifiedUser()`.
- Shadow field injection (e.g., `isAdmin: true`): Rejected by `keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.
- Identity spoofing (`ownerUid != request.auth.uid` or `entryId != request.auth.uid`): Rejected.
- Oversized ID (`>128` chars) or oversized avatar (`>150000` chars): Rejected by `isValidId` and `.size()`.
- Negative `profitBalance` / `lossBalance` or out-of-range `position` (`>20`): Rejected.
- Client-forged `updatedAt`: Rejected by `incoming().updatedAt == request.time`.
- List query without `where('isPublic', '==', true)`: Rejected by `allow list: if existing().isPublic == true`.
