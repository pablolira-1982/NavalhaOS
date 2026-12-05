# Security Specification — NavalhaOS Multi-Tenant Firestore Rules

## 1. Data Invariants

1. **Tenant Isolation**: Every barber, service, client, and appointment MUST reside under `/tenants/{tenantId}/...`, store `tenantId == path.tenantId`, and verify via `get()` that the parent `/tenants/{tenantId}` exists and belongs to `request.auth.uid` (or `isAdmin()`).
2. **Identity & Privilege Integrity**: Users cannot self-assign `role: "admin"` on `/users/{userId}` creation or modify `role` on update; `ownerUid` and `tenantId` are immutable after creation.
3. **Strict Schema & Bounds**: Every document enforces `hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update, bounded string lengths, regex-validated IDs (`^[a-zA-Z0-9_\-]+$`), and bounded arrays (`specialties.size() >= 1 && specialties.size() <= 12`).
4. **Temporal & Terminal Integrity**: `createdAt == request.time` on create, `createdAt` immutable on update, `updatedAt == request.time` on update. Completed or cancelled appointments are locked against non-admin state mutations.
5. **PII Protection & Query Enforcement**: No blanket `isSignedIn()` reads or lists. Every `allow list` validates `resource.data.ownerUid == request.auth.uid || isAdmin()`. Email-based admin fallback requires `request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Self-Assigned Admin Role**: Creating `/users/{uid}` with `role: "admin"`.
2. **Cross-Tenant Barber Injection**: Creating `/tenants/tn_other/barbers/b1` where `tn_other.ownerUid != request.auth.uid`.
3. **Tenant ID Mismatch**: Creating `/tenants/tn_a/services/s1` with `tenantId: "tn_b"`.
4. **Shadow Field Injection**: Creating or updating a tenant with extra undocumented key `isVerified: true`.
5. **ID Poisoning**: Creating `/tenants/invalid..id/barbers/b1` or 200-char document ID.
6. **Unbounded Specialties Array**: Creating a barber with 15 specialties (`> 12`) or non-string first element.
7. **Owner Hijacking on Update**: Updating a tenant or barber to change `ownerUid` to another UID.
8. **Backdated Timestamp**: Creating an appointment with a client-supplied `createdAt` instead of `request.time`.
9. **Terminal State Reopening**: Non-admin updating an appointment whose existing `status` is `"completed"` back to `"scheduled"`.
10. **Orphaned Appointment**: Creating an appointment referencing a non-existent `barberId`, `clientId`, or `serviceId` under the tenant.
11. **Unverified Admin Email Spoof**: Request with admin email token where `email_verified == false`.
12. **PII Blanket Read**: Authenticated non-owner reading `/users/{otherUid}` or `/tenants/{otherTenantId}/clients/{clientId}`.
