# WealthRio Firestore Security Specification

## 1. Data Invariants
1. Every document lives under `/users/{userId}/...` and is strictly isolated to the authenticated owner (`request.auth.uid == userId`).
2. Every write operation requires a verified email (`request.auth.token.email_verified == true`).
3. Every document ID (`userId`, `portfolioId`, `accountId`, `targetId`, `txId`, `watchlistId`, `itemId`, `alertId`, `ruleId`, `screenerId`, `thesisId`, `noteId`, `settingId`) must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters (`settingId` must equal `'default'`).
4. Subcollection records (`accounts`, `targets`, `transactions`, `items`) and portfolio holding alert rules (`portfolioAlertRules`) can only be created or modified if the parent portfolio/watchlist exists and is owned by `request.auth.uid`.
5. `ownerId`, `id`, `portfolioId` / `watchlistId`, `symbol` / `direction` / `metric` (for alert rules), and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
6. No shadow/unexpected fields are permitted (`hasAll` + `hasOnly` on create; `affectedKeys().hasOnly(...)` on update).
7. Every string field has strict `.size()` bounds; `notes.tags` (`<= 20`) and `screeners.conditions` (`<= 30`) and nested UI widget/preset lists (`<= 20`) are strictly bounded with index-0 schema checks.
8. Terminal thesis status (`CLOSED`) blocks subsequent client updates.
9. No PII (`email`, `phone`, `address`) is stored in Firestore collections.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Identity Spoofing on Create**: User `alice` tries to write `/users/bob/portfolios/p1` with `ownerId: "bob"`.
2. **Owner Field Spoofing**: User `alice` writes `/users/alice/screeners/sc1` with `ownerId: "eve"`.
3. **Unverified Email Write**: Signed-in user with `email_verified: false` attempts to create a portfolio, screener, or setting.
4. **Shadow Field Injection**: Create `settings/default` or `portfolioAlertRules/r1` with extra field `isAdmin: true` or `role: "superadmin"`.
5. **Resource Poisoning via ID**: Create screener with document ID length > 128 chars or create `/users/alice/settings/custom` (`settingId != 'default'`).
6. **Oversized String Payload**: Create research note with `content` exceeding 8,000 characters or screener `customFormula` > 300 characters.
7. **Forged Timestamp**: Create transaction or holding alert rule with client timestamp (`createdAt: new Date('2020-01-01')`) instead of `serverTimestamp()`.
8. **Immutable Field Tampering**: Update `portfolioAlertRules/r1` changing `portfolioId`, `symbol`, `direction`, `metric`, `ownerId`, or `createdAt`.
9. **Orphaned Relational Record**: Create `/users/alice/portfolioAlertRules/r1` referencing a `portfolioId` that does not exist or belongs to `bob`.
10. **Value Poisoning on Update**: Update `settings/default` setting `defaultBuyFeePct: 5` (exceeds 0.05) or `riskMaxDrawdownPct: 999`.
11. **Oversized Array Poisoning**: Create screener with `conditions` containing 35 elements or invalid element type `[123]`.
12. **Terminal State Mutation**: Update a thesis whose existing `status == "CLOSED"`.
