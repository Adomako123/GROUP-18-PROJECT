# Campus Clinic Firestore Security Specification

## 1. Data Invariants

1. **Public Service Catalog, Admin-Only Mutations**: Anyone can read `/services/{serviceId}`, but only verified clinic admins (`isAdmin()`) may create, update, or delete services.
2. **Slot Integrity & Capacity Bounds**: `/slots/{slotId}` references an existing `/services/{serviceId}` on creation, starts with `takenCount == 0`, and enforces `0 <= takenCount <= capacity` at all times.
3. **Owner-Scoped Appointments & Atomic Slot Accounting**: An appointment in `/appointments/{appointmentId}` can only be created by a verified signed-in user for themselves (`userId == request.auth.uid`) with `status == 'booked'`, referencing an existing service and slot, and atomically incrementing `slots/{slotId}.takenCount` by `1` in the same batch (`getAfter`).
4. **Strict Appointment State Machine & Terminal Locking**: Regular patients may only transition their own `booked` appointment to `checked_in` (atomically creating `/queueEntries/{appointmentId}` via `existsAfter`) or `cancelled` (atomically decrementing `slots/{slotId}.takenCount` by `1` via `getAfter`). Once `completed`, `cancelled`, or `no_show`, non-admins cannot mutate the appointment.
5. **PII Isolation**: User emails live strictly in `/users/{userId}/private/info` and are readable only by the owning user or verified clinic staff (`isAdmin()`). Public queue records in `/queueEntries/{appointmentId}` contain only a non-PII `patientLabel` and `serviceName`.
6. **Privilege Escalation Prevention**: Only verified admins (`exists(/databases/$(database)/documents/admins/$(uid))` or verified runtime admin email `adomakoserwaabonsu@gmail.com`) can write `/admins/{userId}`, `/services`, or `/meta/{docId}`, or perform staff status updates (`completed` / `no_show`).

---

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Target Path | Attack Category | Payload / Operation | Expected Result |
|---|-------------|-----------------|---------------------|-----------------|
| 1 | `/appointments/appt1` | Identity Spoofing | `create` with `userId: "otherUserUid"` while signed in as `studentA` | `PERMISSION_DENIED` |
| 2 | `/appointments/appt1` | State Shortcutting | `create` with `status: "completed"` instead of `"booked"` | `PERMISSION_DENIED` |
| 3 | `/appointments/appt1` | Shadow Field Injection | `create` with valid fields plus `isAdmin: true` | `PERMISSION_DENIED` |
| 4 | `/appointments/appt1` | Non-Atomic Booking (Sync Gap) | `create` `/appointments/appt1` without incrementing `/slots/{slotId}.takenCount` in batch | `PERMISSION_DENIED` |
| 5 | `/appointments/appt1` | Terminal State Tampering | `update` an appointment whose `status == "cancelled"` back to `"booked"` as `studentA` | `PERMISSION_DENIED` |
| 6 | `/appointments/appt1` | Check-In Sync Gap | `update` `status: "checked_in"` without creating `/queueEntries/appt1` in the same batch | `PERMISSION_DENIED` |
| 7 | `/appointments/appt1` | Client Timestamp Forgery | `create` with `createdAt` set to a fake past `Timestamp` instead of `request.time` | `PERMISSION_DENIED` |
| 8 | `/services/svc..bad` | Path ID Poisoning | `create` or `update` using invalid ID characters (`..` or >128 chars) | `PERMISSION_DENIED` |
| 9 | `/services/svc1` | Value Poisoning | `create` as non-admin or with `name` > 100 chars | `PERMISSION_DENIED` |
| 10 | `/users/studentB/private/info` | PII Leakage | `get` as `studentA` (non-owner, non-admin) | `PERMISSION_DENIED` |
| 11 | `/admins/studentA` | Self-Assigned Role | `create` `/admins/studentA` as `studentA` | `PERMISSION_DENIED` |
| 12 | `/appointments` | Blanket List Scraping | `list` `/appointments` without `where('userId', '==', studentA.uid)` filter | `PERMISSION_DENIED` |
