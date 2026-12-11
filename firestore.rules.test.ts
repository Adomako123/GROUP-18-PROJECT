/**
 * Firestore Security Rules Specification Tests (Dirty Dozen Adversarial Suite).
 * Intended for execution with @firebase/rules-unit-testing against the Firestore Emulator.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  actor: 'studentA' | 'unverifiedUser' | 'anonymous';
  operation: 'create' | 'update' | 'get' | 'list';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on appointment create',
    actor: 'studentA',
    operation: 'create',
    path: 'appointments/appt_spoof',
    payload: {
      userId: 'studentB_uid',
      serviceId: 'svc_general',
      serviceName: 'General Consultation',
      slotId: 'slot_today_0900',
      date: '2026-12-11',
      startTime: '09:00',
      patientName: 'Attacker',
      status: 'booked',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'State Shortcutting on appointment create (booked -> completed)',
    actor: 'studentA',
    operation: 'create',
    path: 'appointments/appt_shortcut',
    payload: {
      userId: 'studentA_uid',
      serviceId: 'svc_general',
      serviceName: 'General Consultation',
      slotId: 'slot_today_0900',
      date: '2026-12-11',
      startTime: '09:00',
      patientName: 'Student A',
      status: 'completed',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow Field Injection (extra isVerified / role field)',
    actor: 'studentA',
    operation: 'create',
    path: 'appointments/appt_shadow',
    payload: {
      userId: 'studentA_uid',
      serviceId: 'svc_general',
      serviceName: 'General Consultation',
      slotId: 'slot_today_0900',
      date: '2026-12-11',
      startTime: '09:00',
      patientName: 'Student A',
      status: 'booked',
      isAdminOverride: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Non-Atomic Booking without incrementing slot takenCount',
    actor: 'studentA',
    operation: 'create',
    path: 'appointments/appt_nonatomic',
    payload: {
      userId: 'studentA_uid',
      serviceId: 'svc_general',
      serviceName: 'General Consultation',
      slotId: 'slot_today_0900',
      date: '2026-12-11',
      startTime: '09:00',
      patientName: 'Student A',
      status: 'booked',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Terminal State Tampering on cancelled appointment',
    actor: 'studentA',
    operation: 'update',
    path: 'appointments/appt_cancelled',
    payload: { status: 'booked' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Check-In Sync Gap without creating queueEntries doc',
    actor: 'studentA',
    operation: 'update',
    path: 'appointments/appt_booked',
    payload: { status: 'checked_in' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Client Timestamp Forgery on user profile',
    actor: 'studentA',
    operation: 'create',
    path: 'users/studentA_uid',
    payload: {
      displayName: 'Student A',
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Path ID Poisoning with invalid characters',
    actor: 'studentA',
    operation: 'create',
    path: 'services/bad$id..poison',
    payload: {
      name: 'Fake Service',
      description: 'Poison',
      durationMinutes: 10,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Value Poisoning with oversized string on service name',
    actor: 'studentA',
    operation: 'create',
    path: 'services/svc_poison',
    payload: {
      name: 'X'.repeat(500),
      description: 'Desc',
      durationMinutes: 15,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'PII Leakage reading another user private email document',
    actor: 'studentA',
    operation: 'get',
    path: 'users/studentB_uid/private/info',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Self-Assigned Admin Role creation',
    actor: 'studentA',
    operation: 'create',
    path: 'admins/studentA_uid',
    payload: { createdAt: 'serverTimestamp' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unfiltered List Query scraping all appointments',
    actor: 'studentA',
    operation: 'list',
    path: 'appointments',
    expected: 'PERMISSION_DENIED',
  },
];
