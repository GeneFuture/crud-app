/**
 * Seed tasks used by the mock adapter when storage has never been initialized.
 * Each entry uses a real UUID v4 literal and a fixed 2026 ISO timestamp.
 */
export const MOCK_TASKS = Object.freeze([
  Object.freeze({
    id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
    title: 'Draft release notes',
    completed: true,
    createdAt: '2026-01-15T09:00:00.000Z',
  }),
  Object.freeze({
    id: 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e',
    title: 'Review pull requests',
    completed: false,
    createdAt: '2026-02-20T14:30:00.000Z',
  }),
  Object.freeze({
    id: 'c3d4e5f6-a7b8-4c9d-0e1f-2a3b4c5d6e7f',
    title: 'Update onboarding docs',
    completed: true,
    createdAt: '2026-03-10T11:15:00.000Z',
  }),
])
