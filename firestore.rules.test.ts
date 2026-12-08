/**
 * Security Rules Verification Suite (Dirty Dozen Adversarial Payloads)
 * Intended for @firebase/rules-unit-testing against local Firestore emulator.
 */

export const DIRTY_DOZEN_CASES = [
  {
    name: '1. Student attempts privilege escalation to admin role on profile create',
    collection: 'users/student123',
    operation: 'create',
    auth: { uid: 'student123', email: 'student@uni.edu', email_verified: true },
    payload: { uid: 'student123', displayName: 'Alex', role: 'admin', shareDirectoryProfile: true },
    expected: 'PERMISSION_DENIED'
  },
  {
    name: '2. Shadow field injection on CourseUnit creation',
    collection: 'courses/cs101',
    operation: 'create',
    auth: { uid: 'faculty1', email: 'ismailkasule77@gmail.com', email_verified: true },
    payload: { code: 'CS101', title: 'Intro', isVerified: true },
    expected: 'PERMISSION_DENIED'
  },
  {
    name: '3. Unverified email spoofing super admin email',
    collection: 'institution/config',
    operation: 'update',
    auth: { uid: 'attacker', email: 'ismailkasule77@gmail.com', email_verified: false },
    payload: { universityName: 'Spoofed U' },
    expected: 'PERMISSION_DENIED'
  },
  {
    name: '4. Student attempts to write or modify their own grade',
    collection: 'grades/g1',
    operation: 'create',
    auth: { uid: 'student123', email: 's@uni.edu', email_verified: true },
    payload: { studentUid: 'student123', score: 100, maxScore: 100 },
    expected: 'PERMISSION_DENIED'
  },
  {
    name: '5. Authenticated peer attempts to read another user private PII settings',
    collection: 'users/otherUser/private/settings',
    operation: 'get',
    auth: { uid: 'student123', email: 's@uni.edu', email_verified: true },
    payload: null,
    expected: 'PERMISSION_DENIED'
  },
  {
    name: '6. Third party eavesdrops on private DirectMessage',
    collection: 'messages/msg1',
    operation: 'get',
    auth: { uid: 'outsider', email: 'o@uni.edu', email_verified: true },
    payload: null,
    expected: 'PERMISSION_DENIED'
  },
  {
    name: '7. Path variable ID poisoning with invalid characters',
    collection: 'courses/bad$id..slash',
    operation: 'create',
    auth: { uid: 'faculty1', email: 'ismailkasule77@gmail.com', email_verified: true },
    payload: { code: 'CS101' },
    expected: 'PERMISSION_DENIED'
  },
  {
    name: '8. Oversized string payload exceeding bounds',
    collection: 'messages/msg2',
    operation: 'create',
    auth: { uid: 'student123', email: 's@uni.edu', email_verified: true },
    payload: { body: 'x'.repeat(10000) },
    expected: 'PERMISSION_DENIED'
  },
  {
    name: '9. Client timestamp forgery instead of serverTimestamp',
    collection: 'events/ev1',
    operation: 'create',
    auth: { uid: 'faculty1', email: 'ismailkasule77@gmail.com', email_verified: true },
    payload: { title: 'Fake', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED'
  },
  {
    name: '10. Immutable ownership hijack on Enrollment update',
    collection: 'enrollments/enr1',
    operation: 'update',
    auth: { uid: 'student123', email: 's@uni.edu', email_verified: true },
    payload: { studentUid: 'otherStudent', status: 'enrolled' },
    expected: 'PERMISSION_DENIED'
  },
  {
    name: '11. Value type poisoning on GradeRecord update',
    collection: 'grades/g1',
    operation: 'update',
    auth: { uid: 'faculty1', email: 'ismailkasule77@gmail.com', email_verified: true },
    payload: { score: -50 },
    expected: 'PERMISSION_DENIED'
  },
  {
    name: '12. Unscoped blanket list query on grades collection by student',
    collection: 'grades',
    operation: 'list',
    auth: { uid: 'student123', email: 's@uni.edu', email_verified: true },
    payload: null,
    expected: 'PERMISSION_DENIED'
  }
];
