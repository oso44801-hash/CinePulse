/**
 * CinePulse — Documented Dirty Dozen Firestore Rules Test Suite
 * Compatible with @firebase/rules-unit-testing when running the local Firestore emulator.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  actor: 'viewer' | 'spoofedAdmin' | 'admin' | 'otherViewer';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Non-admin attempts to create a catalog title',
    actor: 'viewer',
    operation: 'create',
    path: 'titles/injected_1',
    payload: { title: 'Unauthorized', status: 'published' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified email spoof matching primary admin email',
    actor: 'spoofedAdmin',
    operation: 'create',
    path: 'titles/spoof_1',
    payload: { title: 'Spoofed', status: 'published' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Viewer attempts to get a draft title',
    actor: 'viewer',
    operation: 'get',
    path: 'titles/draft_secret',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Viewer attempts unfiltered list query on titles',
    actor: 'viewer',
    operation: 'list',
    path: 'titles',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Admin sends shadow field on title create',
    actor: 'admin',
    operation: 'create',
    path: 'titles/shadow_1',
    payload: { title: 'Valid', isGhostField: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Admin injects javascript: URI into watchUrl',
    actor: 'admin',
    operation: 'update',
    path: 'titles/sample_1',
    payload: { watchUrl: 'javascript:alert(1)' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Admin supplies forged client timestamp instead of request.time',
    actor: 'admin',
    operation: 'create',
    path: 'titles/forged_time',
    payload: { title: 'Time', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Viewer attempts self-promotion in /admins',
    actor: 'viewer',
    operation: 'create',
    path: 'admins/viewer_uid',
    payload: { uid: 'viewer_uid', label: 'Me', email: 'viewer@example.com' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'ID poisoning with 200-char document ID',
    actor: 'admin',
    operation: 'create',
    path: `titles/${'a'.repeat(200)}`,
    payload: { title: 'Long ID' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Viewer attempts to toggle maintenanceMode in /settings/global',
    actor: 'viewer',
    operation: 'update',
    path: 'settings/global',
    payload: { maintenanceMode: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Cross-user read of private Mi Lista subcollection',
    actor: 'otherViewer',
    operation: 'list',
    path: 'users/viewer_uid/library',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Orphaned library record with out-of-range progressPercent',
    actor: 'viewer',
    operation: 'create',
    path: 'users/viewer_uid/library/missing_title',
    payload: { userId: 'viewer_uid', titleId: 'missing_title', progressPercent: 999 },
    expected: 'PERMISSION_DENIED',
  },
];
