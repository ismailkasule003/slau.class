# Security Specification & Hardened Rules Plan

## 1. Data Invariants
1. **Master Gate & Role Separation**: Unauthenticated users cannot read or write any academic, personal, or messaging records. Only `institution/config` (non-PII university name, tagline, logo, term) allows single-doc `get` so the login screen renders institutional branding.
2. **No Self-Escalation of Privilege**: A newly created `/users/{userId}` document with `role` `'faculty'` or `'admin'` is forbidden unless the caller is already a verified admin (`isSuperAdminToken()` or `/admins/{uid}`). Standard self-registration through the Student Portal can only create `role == 'student'` and `uid == request.auth.uid`.
3. **PII Isolation**: Email addresses, phone numbers, and granular notification/privacy preferences live exclusively under `/users/{userId}/private/settings`, readable and writable only by `isOwner(userId)` or `isAdmin()`.
4. **Immutable Ownership & Temporal Integrity**: `createdAt == request.time` on creation; `updatedAt == request.time` on update; `createdAt`, `uid`, `studentUid`, `lecturerUid`, and `courseId` are immutable after creation.
5. **No Blanket List Queries**: Every `allow list` rule evaluates `resource.data` directly (e.g., `resource.data.studentUid == request.auth.uid`, `resource.data.lecturerUid == request.auth.uid`, `request.auth.uid in resource.data.participantUids`, `resource.data.published == true`, or `isSuperAdminToken()`) with zero `get()` or `exists()` lookups.
6. **Strict Schema & Bounds**: Every write executes `isValid[Entity](incoming())`, enforcing `keys().hasAll(...)`, `keys().hasOnly(...)`, explicit type checks, string `.size()` bounds, numeric bounds, and regex ID validation (`^[a-zA-Z0-9_\-]+$`).

## 2. Dirty Dozen Adversarial Payloads
1. **Privilege Escalation**: Student sends `POST /users/{uid}` with `role: 'admin'`. -> **Expected: PERMISSION_DENIED**.
2. **Shadow Field Injection**: User appends `isVerified: true` or `bypassQuota: true` to a `CourseUnit` or `Enrollment`. -> **Expected: PERMISSION_DENIED** via `keys().hasOnly(...)`.
3. **Email Spoofing**: Caller presents `request.auth.token.email == 'ismailkasule77@gmail.com'` with `email_verified: false`. -> **Expected: PERMISSION_DENIED** because `isSuperAdminToken()` requires `email_verified == true`.
4. **Cross-Student Grade Tampering**: Student attempts to create or update `/grades/{gradeId}` for their own or another student's record. -> **Expected: PERMISSION_DENIED** (only course `lecturerUid` or admin may write grades).
5. **PII Scraping**: Authenticated student attempts `get /users/{otherUid}/private/settings`. -> **Expected: PERMISSION_DENIED**.
6. **Message Eavesdropping**: Third user attempts `get` or `list` on `/messages/{messageId}` where their UID is not in `participantUids`. -> **Expected: PERMISSION_DENIED**.
7. **ID Poisoning**: Attacker writes document with 500-char ID or special characters (`../admin`). -> **Expected: PERMISSION_DENIED** via `isValidId()`.
8. **Payload Exhaustion**: Attacker submits a 200KB string in `DirectMessage.body` or `CourseUnit.title`. -> **Expected: PERMISSION_DENIED** via `.size()` caps.
9. **Client Timestamp Forgery**: Attacker writes `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`. -> **Expected: PERMISSION_DENIED**.
10. **Immutable Ownership Hijack**: User attempts `update` on `Enrollment` modifying `studentUid` or `courseId`. -> **Expected: PERMISSION_DENIED**.
11. **Type Poisoning on Update**: Attacker updates `GradeRecord.score` with a string `"100"` or negative `-50`. -> **Expected: PERMISSION_DENIED** via `isValidGradeRecord(incoming())`.
12. **Blanket Collection Scrape**: Student attempts `list /grades` without `where('studentUid', '==', uid)`. -> **Expected: PERMISSION_DENIED**.
