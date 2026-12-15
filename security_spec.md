# Baiswara Solar Agency App — Firestore Security Specification

## 1. Data Invariants
1. **Strict Workspace Ownership & PII Isolation**: Every document across `agencyConfigs`, `officers`, `attendanceLogs`, `taClaims`, `salesRecords`, and `auditLogs` contains an immutable `ownerId` matching the authenticated verified user (`request.auth.uid`), or is managed by a verified admin (`admins/{uid}` or bootstrapped verified email `dwivedisomil198@gmail.com`). No blanket `isSignedIn()` reads or list queries are allowed.
2. **Relational Consistency**: Every `attendanceLogs`, `taClaims`, and `salesRecords` document created MUST reference an existing parent officer in `/officers/{officerId}` owned by the same `ownerId`.
3. **Temporal Integrity**: `createdAt` MUST equal `request.time` on create and remain immutable on update. `updatedAt` MUST equal `request.time` on create and update.
4. **Action-Based Updates & Terminal State Locking**: Every `update` validates the complete incoming document via `isValid[Entity](incoming())`, restricts modified keys via `affectedKeys().hasOnly([...])`, and blocks further non-admin mutations once a `taClaims` record reaches `Reimbursed`.
5. **Path ID & Payload Boundary Guards**: All single-document operations validate document IDs via `isValidId()` (`<= 128` chars, `^[a-zA-Z0-9_\-]+$`), and all strings and numeric fields enforce strict bounds.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Yield PERMISSION_DENIED)
1. **Unauthenticated Read**: Read `/officers/off-1` with `auth = null`.
2. **Unverified Email Spoof**: Write `/officers/off-1` with `email = "dwivedisomil198@gmail.com"` and `email_verified = false`.
3. **Cross-Tenant PII Read**: User B attempts `get` on User A's `/officers/off-1` (contains phone number).
4. **Blanket List Scraping**: User B runs unscoped `list` on `/salesRecords` without matching `ownerId == request.auth.uid`.
5. **Identity Spoofing on Create**: User A creates `/officers/off-x` with `ownerId: "user-b"`.
6. **Shadow Ghost Field Injection**: User A creates `/salesRecords/sale-x` with extra field `isSuperAdmin: true`.
7. **Orphaned Sales Record**: User A creates `/salesRecords/sale-x` referencing nonexistent `officerId: "ghost-999"`.
8. **Backdated Timestamp Forge**: User A creates `/attendanceLogs/att-x` with client-supplied `createdAt` != `request.time`.
9. **Immutable Owner Tampering**: User A updates `/officers/off-1` changing `ownerId` or `createdAt`.
10. **Terminal State Violation**: Non-admin attempts to edit `distanceKm` or `status` of a `taClaims` document already marked `status: "Reimbursed"`.
11. **ID Poisoning Attack**: User A writes to `/officers/a..2000-chars-junk!@#` violating `isValidId()`.
12. **Value Poisoning on Update**: User A updates `/taClaims/ta-1` setting `totalTaAmount: "99999999"` (wrong type) or `employerNote` > 200 chars.
