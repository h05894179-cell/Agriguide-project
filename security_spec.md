# Krishi Suraksha Security Specification

## 1. Data Invariants
1. **Identity & PII Isolation**: Farmer profiles (`/users/{userId}`) are readable and writable only by the authenticated verified owner (`request.auth.uid == userId && email_verified == true`) or an authorized reviewer/admin. Phone numbers and exact farm coordinates are never stored or exposed.
2. **Soil Chemistry Bounds**: `soilReports/{reportId}` rejects impossible pH values outside `[0, 14]`, negative macro/micronutrient numbers, and oversized strings.
3. **Referential Integrity**: `observations/{observationId}` cannot be created without referencing an existing `cropRecords/{cropId}` owned by the same `request.auth.uid`.
4. **Reviewed Knowledge & Product Gate**: Only authorized reviewers (`isAdmin()`) may create, update, or publish `knowledgeArticles` and `approvedProducts`. Non-admin signed-in users can read only `status == 'reviewed'` documents.
5. **Advisory Audit Immutability**: Once created by a verified farmer, `advisories/{advisoryId}` locks `userId`, `inputs`, `recommendations`, `generatedAt`, and `reviewedKnowledgeVersion`; farmers cannot forge `reviewerStatus: 'expert_verified'`. Only admins can update `reviewerStatus` and `reviewerNotes`.
6. **Path & Array Bounds**: Every document ID matches `^[a-zA-Z0-9_-]+$` (`<= 128` chars), all strings enforce `maxLength`, and all arrays enforce bounded `.size()`.

## 2. The Dirty Dozen Adversarial Payloads
1. **Unverified Email Admin Spoof**: `request.auth.token.email == 'h05894179@gmail.com'` with `email_verified: false` attempts to write `approvedProducts`. -> `PERMISSION_DENIED`.
2. **Owner Spoofing on SoilReport**: User A attempts to create `soilReports/rep_1` with `userId: "user_B"`. -> `PERMISSION_DENIED`.
3. **Impossible Soil pH Injection**: User A creates `soilReports/rep_2` with `ph: 25`. -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: User A creates `cropRecords/crop_1` with extra ghost field `isApproved: true`. -> `PERMISSION_DENIED`.
5. **Orphaned Observation**: User A creates `observations/obs_1` pointing to non-existent `cropId: "fake_crop"`. -> `PERMISSION_DENIED`.
6. **Cross-User Observation Hijack**: User A creates `observations/obs_2` pointing to User B's `cropId`. -> `PERMISSION_DENIED`.
7. **Farmer Self-Promotion to Reviewer**: User A writes `/admins/user_A` to grant themselves `role: "admin"`. -> `PERMISSION_DENIED`.
8. **Farmer Tampering with Product Registry**: User A attempts to create an unreviewed pesticide in `/approvedProducts/prod_x`. -> `PERMISSION_DENIED`.
9. **Farmer Forging Expert Verification**: User A updates their `advisories/adv_1` to set `reviewerStatus: "expert_verified"`. -> `PERMISSION_DENIED`.
10. **PII Cross-Tenant Read**: User A attempts `get` or `list` on `/users/user_B`. -> `PERMISSION_DENIED`.
11. **Oversized ID Poisoning**: User A writes `/cropRecords/<200-char-id>`. -> `PERMISSION_DENIED`.
12. **Client-Forged Timestamp**: User A creates `soilReports/rep_3` with backdated `createdAt` instead of `request.time`. -> `PERMISSION_DENIED`.
