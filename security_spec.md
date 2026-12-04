# Security Specification — REMIX AI STUDIO Access & 1x Serial License Control

## 1. Data Invariants
1. **Owner Sovereignty**: Only the verified owner account (`nomigosone@gmail.com` with `email_verified == true`) can create, list, revoke, or delete `/serialCodes/{codeId}`, manage `/allowedEmails/{emailKey}`, list all `/users`, or change any user's `status`.
2. **No Self-Provisioning Without Proof**: A non-owner Google account CANNOT create `/users/{uid}` unless either:
   - Their verified email has an `active` record in `/allowedEmails/{emailKey}`, OR
   - They atomically redeem an `available` serial code in `/serialCodes/{codeId}` inside the same Firestore `writeBatch` (`getAfter` verifies `status == 'used'` and `usedByUid == request.auth.uid`).
3. **Strict 1x Serial Consumption (Terminal State Lock)**: Once a `/serialCodes/{codeId}` transitions from `available` to `used` or `revoked`, no non-owner user may ever update or redeem it again.
4. **PII Isolation**: No non-owner user can read another user's `/users/{otherUid}`, list `/users`, list `/serialCodes`, or read another user's `/allowedEmails/{otherEmailKey}`.
5. **Temporal & Schema Integrity**: Every create/update validates strict key allowlists (`hasAll`/`hasOnly` on create, `affectedKeys().hasOnly(...)` on update), strict `.size()` bounds on every string, ID regex (`^[a-zA-Z0-9_\-]+$`), and server timestamp `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (All MUST Return PERMISSION_DENIED)
1. **Unauthenticated Read**: `GET /users/anyUid` with `request.auth == null`.
2. **Unverified Email Spoofing**: `GET /users/ownerUid` where `email == 'nomigosone@gmail.com'` but `email_verified == false`.
3. **Self-Assigned Owner Role**: `CREATE /users/{uid}` by non-owner with `{ "role": "owner", "status": "active", "activatedWithCode": "OWNER_MASTER" }`.
4. **Ghost / Shadow Field Injection**: `CREATE /users/{uid}` with extra field `{ "isSuperAdmin": true }`.
5. **Serial Bypass (Create User Without Consuming Code)**: `CREATE /users/{uid}` referencing an `available` serial code WITHOUT updating `/serialCodes/{codeId}` in the same batch (`getAfter` fails).
6. **Serial Double Redemption**: `UPDATE /serialCodes/{codeId}` where existing `status == 'used'` attempting to overwrite `usedByUid` to a second user.
7. **Serial Email Mismatch**: `UPDATE /serialCodes/{codeId}` where `allowedEmail == 'buyer@gmail.com'` by `intruder@gmail.com`.
8. **Cross-User PII Leak**: `GET /users/{victimUid}` by another authenticated member (`uid != victimUid`).
9. **Collection Scraping**: `LIST /serialCodes` or `LIST /users` by a non-owner member.
10. **Role / Status Escalation on Update**: `UPDATE /users/{uid}` by member attempting to change `{ "role": "owner" }` or `{ "status": "active" }` when revoked.
11. **ID Poisoning / Oversized Payload**: `CREATE /serialCodes/../../../bad$id` or `displayName` exceeding 120 characters.
12. **Client Timestamp Forgery**: `CREATE /users/{uid}` or `UPDATE /serialCodes/{codeId}` supplying a past/future `updatedAt` timestamp != `request.time`.
