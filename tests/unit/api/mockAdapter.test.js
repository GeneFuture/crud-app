import axios from 'axios'
import { describe, expect, it } from 'vitest'
import { createMockAdapter } from '../../../src/api/mockAdapter.js'
import { HTTP_STATUS } from '../../../src/api/errors.js'
import { STORAGE_KEY_TASKS } from '../../../src/lib/constants.js'
import { MOCK_TASKS } from '../../../src/data/mockTasks.js'
import { createMemoryStorage } from '../../helpers/createMemoryStorage.js'

const FIXED_NOW = '2026-08-25T08:00:00.000Z'
const SEED_ID = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d'

function createHarness(overrides = {}) {
  const storage = overrides.storage ?? createMemoryStorage()
  const client = axios.create({
    adapter: createMockAdapter({
      storage,
      delayMs: 0,
      jitterMs: 0,
      now: () => FIXED_NOW,
      ...overrides,
    }),
  })
  return { client, storage }
}

function seedTasks(storage, tasks) {
  storage.setItem(STORAGE_KEY_TASKS, JSON.stringify(tasks))
}

function seedTask(storage, overrides = {}) {
  const task = {
    id: SEED_ID,
    title: 'Seeded task',
    completed: false,
    createdAt: FIXED_NOW,
    ...overrides,
  }
  seedTasks(storage, [task])
  return task
}

async function catchError(promise) {
  try {
    await promise
    return null
  } catch (error) {
    return error
  }
}

describe('seeding behavior', () => {
  it('returns MOCK_TASKS and persists them when storage is uninitialized (null)', async () => {
    const { client, storage } = createHarness()

    const response = await client.get('/api/tasks')
    expect(response.status).toBe(HTTP_STATUS.OK)
    expect(response.data.data).toEqual(
      MOCK_TASKS.map((task) => ({ ...task })),
    )

    const stored = JSON.parse(storage.getItem(STORAGE_KEY_TASKS))
    expect(stored).toEqual(MOCK_TASKS.map((task) => ({ ...task })))
  })

  it('returns empty list when storage is already "[]" (user deleted everything)', async () => {
    const storage = createMemoryStorage()
    storage.setItem(STORAGE_KEY_TASKS, '[]')
    const { client } = createHarness({ storage })

    const response = await client.get('/api/tasks')
    expect(response.data.data).toEqual([])
    expect(response.data.meta.total).toBe(0)
  })

  it('recovers gracefully from corrupted stored JSON', async () => {
    const storage = createMemoryStorage()
    storage.setItem(STORAGE_KEY_TASKS, '{not-json')
    const { client } = createHarness({ storage })

    const response = await client.get('/api/tasks')
    expect(response.status).toBe(HTTP_STATUS.OK)
    expect(response.data.data).toEqual([])
  })
})

describe('GET /api/tasks', () => {
  it('returns seeded tasks with meta', async () => {
    const storage = createMemoryStorage()
    const seeded = seedTask(storage)
    const { client } = createHarness({ storage })

    const response = await client.get('/api/tasks')
    expect(response.data.data).toEqual([seeded])
    expect(response.data.meta.total).toBe(1)
  })
})

describe('POST /api/tasks', () => {
  it('creates a task and persists it', async () => {
    const storage = createMemoryStorage()
    // Pre-initialize with empty to prevent MOCK_TASKS seeding
    storage.setItem(STORAGE_KEY_TASKS, '[]')
    const { client } = createHarness({ storage })

    const response = await client.post('/api/tasks', { title: 'Buy milk' })

    expect(response.status).toBe(HTTP_STATUS.CREATED)
    const task = response.data.data
    expect(task).toMatchObject({
      title: 'Buy milk',
      completed: false,
      createdAt: FIXED_NOW,
    })
    expect(task.id).toMatch(/[0-9a-f-]{36}/)

    const stored = JSON.parse(storage.getItem(STORAGE_KEY_TASKS))
    expect(stored).toEqual([task])
  })

  it('accumulates multiple tasks', async () => {
    const storage = createMemoryStorage()
    storage.setItem(STORAGE_KEY_TASKS, '[]')
    const { client } = createHarness({ storage })

    await client.post('/api/tasks', { title: 'First' })
    await client.post('/api/tasks', { title: 'Second' })

    const response = await client.get('/api/tasks')
    expect(response.data.meta.total).toBe(2)
  })

  it('rejects an empty title with 400 and issue details', async () => {
    const { client } = createHarness()

    const error = await catchError(client.post('/api/tasks', { title: '' }))

    expect(error.response.status).toBe(HTTP_STATUS.BAD_REQUEST)
    expect(error.response.data.error.message).toBe('Validation failed')
    expect(error.response.data.error.details.some((d) => d.path === 'title')).toBe(true)
  })

  it('rejects a title exceeding 100 characters with 400', async () => {
    const { client } = createHarness()

    const error = await catchError(
      client.post('/api/tasks', { title: 'x'.repeat(101) }),
    )
    expect(error.response.status).toBe(HTTP_STATUS.BAD_REQUEST)
  })

  it('rejects a missing body with 400', async () => {
    const { client } = createHarness()

    const error = await catchError(client.post('/api/tasks'))
    expect(error.response.status).toBe(HTTP_STATUS.BAD_REQUEST)
  })
})

describe('PATCH /api/tasks/:id', () => {
  it('toggles completed while preserving other fields', async () => {
    const storage = createMemoryStorage()
    const seeded = seedTask(storage, { title: 'Keep me' })
    const { client } = createHarness({ storage })

    const response = await client.patch(`/api/tasks/${SEED_ID}`, {
      completed: true,
    })

    expect(response.status).toBe(HTTP_STATUS.OK)
    expect(response.data.data).toMatchObject({
      ...seeded,
      completed: true,
    })
  })

  it('updates a single text field', async () => {
    const storage = createMemoryStorage()
    seedTask(storage)
    const { client } = createHarness({ storage })

    const response = await client.patch(`/api/tasks/${SEED_ID}`, {
      title: 'Renamed',
    })
    expect(response.data.data.title).toBe('Renamed')
    expect(response.data.data.completed).toBe(false)
  })

  it('returns 404 for an unknown id', async () => {
    const { client } = createHarness()

    const error = await catchError(
      client.patch('/api/tasks/missing-uuid', { completed: true }),
    )
    expect(error.response.status).toBe(HTTP_STATUS.NOT_FOUND)
    expect(error.response.data.error.message).toBe('Task not found')
  })

  it('returns 400 for an invalid patch field', async () => {
    const storage = createMemoryStorage()
    seedTask(storage)
    const { client } = createHarness({ storage })

    const error = await catchError(
      client.patch(`/api/tasks/${SEED_ID}`, { completed: 'yes' }),
    )
    expect(error.response.status).toBe(HTTP_STATUS.BAD_REQUEST)
  })
})

describe('DELETE /api/tasks/:id', () => {
  it('removes the task and returns 204', async () => {
    const storage = createMemoryStorage()
    seedTask(storage)
    const { client } = createHarness({ storage })

    const response = await client.delete(`/api/tasks/${SEED_ID}`)

    expect(response.status).toBe(HTTP_STATUS.NO_CONTENT)
    expect(JSON.parse(storage.getItem(STORAGE_KEY_TASKS))).toEqual([])
  })

  it('keeps the remaining tasks intact', async () => {
    const storage = createMemoryStorage()
    const base = seedTask(storage)
    seedTasks(storage, [{ ...base, id: 'a' }, { ...base, id: 'b' }])
    const { client } = createHarness({ storage })

    await client.delete('/api/tasks/a')

    const response = await client.get('/api/tasks')
    expect(response.data.data.map((task) => task.id)).toEqual(['b'])
  })

  it('returns 404 for an unknown id', async () => {
    const { client } = createHarness()

    const error = await catchError(client.delete('/api/tasks/missing-uuid'))
    expect(error.response.status).toBe(HTTP_STATUS.NOT_FOUND)
  })
})

describe('routing', () => {
  it('returns 404 for an unknown path', async () => {
    const { client } = createHarness()

    const error = await catchError(client.get('/api/unknown'))
    expect(error.response.status).toBe(HTTP_STATUS.NOT_FOUND)
    expect(error.response.data.error.message).toBe('Not found')
  })

  it('returns 404 for an unsupported method on the collection', async () => {
    const { client } = createHarness()

    const error = await catchError(client.delete('/api/tasks'))
    expect(error.response.status).toBe(HTTP_STATUS.NOT_FOUND)
  })

  it('returns 404 for GET /api/tasks/:id (unsupported route)', async () => {
    const { client } = createHarness()

    const error = await catchError(client.get('/api/tasks/some-id'))
    expect(error.response.status).toBe(HTTP_STATUS.NOT_FOUND)
  })
})
