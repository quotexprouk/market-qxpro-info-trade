# Firestore Security Spec

## Data Invariants
1. `/leaderboardEntries/{entryId}` stores only non-PII public leaderboard display fields (`ownerUid`, `accountUid`, `displayName`, `country`, `profitBalance`, `lossBalance`, `netProfit`, `position`, optional `avatarUrl`, `isPublic`, `updatedAt`). No emails, phone numbers, addresses, or license keys are ever persisted in this collection.
2. Only verified authenticated users (`request.auth != null && request.auth.token.email_verified == true`) can create, update, or delete their own leaderboard document where `entryId == request.auth.uid` and `ownerUid == request.auth.uid`.
3. `/walletAccounts/{accountUid}` stores non-PII cross-device trading balances (`ownerUid`, `accountUid`, `nickname`, `country`, `currency`, `liveBalance`, `demoBalance`, `isOnline`, `lastAdminBalanceSetAtMs`, `updatedAt`).
   - Verified owners can `get` / `list` only their own wallet (`resource.data.ownerUid == request.auth.uid`).
   - Non-admin owners MUST initialize `liveBalance == 0` and `lastAdminBalanceSetAtMs == 0` on `create`.
   - Non-admin owners can update their own wallet metadata and trade-settled `liveBalance` (`0 <= incoming <= existing * 2 + 3000`), but CANNOT change `ownerUid`, `accountUid`, or `lastAdminBalanceSetAtMs`.
   - Verified admins (`email_verified == true` and email matches bootstrapped admin `cr24.7.support@gmail.com` or exists in `/admins/{uid}`) can `get`, `list`, `create`, and `update` any wallet's `liveBalance` and `lastAdminBalanceSetAtMs` across devices and IPs.
4. `/userProfiles/{ownerUid}` isolates private user PII (`email`). Only the owning verified user (`ownerUid == request.auth.uid`) or a verified admin (`isAdmin()`) may `get` or `list` profiles.
5. Every write across all collections enforces strict schema keys (`hasAll` + `hasOnly`), `affectedKeys().hasOnly(...)` on update, bounded numeric ranges, string size caps, `isValidId(...)`, and server timestamp (`updatedAt == request.time`).

## Red Team Payloads Covered
- Unauthenticated `create` / `update` / `delete` / `list` on `/walletAccounts` or `/userProfiles`: Rejected by `isVerifiedUser()` / `isAdmin()`.
- Unverified email token spoofing (`email: 'cr24.7.support@gmail.com'`, `email_verified: false`): Rejected by `isVerifiedUser()` inside `isAdmin()`.
- Shadow field injection (`isAdmin: true`, `role: 'admin'`): Rejected by `keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.
- Self-minting balance on wallet create (`liveBalance: 50000` by non-admin): Rejected by `incoming().liveBalance == 0`.
- Spoofing admin balance push (`lastAdminBalanceSetAtMs` changed by non-admin): Rejected by `incoming().lastAdminBalanceSetAtMs == existing().lastAdminBalanceSetAtMs`.
- Jumping balance from `$0` to `$1,000,000` by non-admin update: Rejected by `incoming().liveBalance <= existing().liveBalance * 2 + 3000`.
- Identity spoofing (`ownerUid != request.auth.uid` or `accountUid != pathId`): Rejected.
- Non-owner PII read (`get` / `list` on `/userProfiles/{otherUid}`): Rejected by `existing().ownerUid == request.auth.uid || isAdmin()`.
- Oversized ID (`>128` chars) or oversized strings: Rejected by `isValidId` and `.size()`.
- Client-forged `updatedAt`: Rejected by `incoming().updatedAt == request.time`.
