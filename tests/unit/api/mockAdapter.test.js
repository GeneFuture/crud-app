import axios from 'axios'
import { describe, expect, it } from 'vitest'
import { createMockAdapter } from '../../../src/api/mockAdapter.js'
import {
  HTTP_STATUS,
} from '../../../src/api/errors.js'
import { STORAGE_KEY_TODOS } from '../../../src/lib/constants.js'
import { createMemoryStorage } from '../../helpers/createMemoryStorage.js'

const FIXED_NOW = '2026-08-25T08:00:00.000Z'
const LATER_NOW = '2026-08-25T09:30:00.000Z'
const SEED_ID = '3f2b8c1a-9d4e-4a7b-8c1d-2e5f6a7b8c9d'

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

function seedTodos(storage, todos) {
  storage.setItem(STORAGE_KEY_TODOS, JSON.stringify(todos))
}

function seedTodo(storage, overrides = {}) {
  const todo = {
    id: SEED_ID,
    title: 'Seeded task',
    description: '',
    completed: false,
    priority: 'medium',
    createdAt: FIXED_NOW,
    updatedAt: FIXED_NOW,
    ...overrides,
  }
  seedTodos(storage, [todo])
  return todo
}

async function catchError(promise) {
  try {
    await promise
    return null
  } catch (error) {
    return error
  }
}

describe('GET /api/todos', () => {
  it('returns an empty list with meta when storage is empty', async () => {
    const { client } = createHarness()
    const response = await client.get('/api/todos')

    expect(response.status).toBe(HTTP_STATUS.OK)
    expect(response.data).toEqual({ data: [], meta: { total: 0 } })
  })

  it('returns seeded todos', async () => {
    const storage = createMemoryStorage()
    const seeded = seedTodo(storage)
    const { client } = createHarness({ storage })

    const response = await client.get('/api/todos')
    expect(response.data.data).toEqual([seeded])
    expect(response.data.meta.total).toBe(1)
  })

  it('recovers gracefully from corrupted stored JSON', async () => {
    const storage = createMemoryStorage()
    storage.setItem(STORAGE_KEY_TODOS, '{not-json')
    const { client } = createHarness({ storage })

    const response = await client.get('/api/todos')
    expect(response.status).toBe(HTTP_STATUS.OK)
    expect(response.data.data).toEqual([])
  })
})

describe('POST /api/todos', () => {
  it('creates a todo with defaults and persists it', async () => {
    const { client, storage } = createHarness()

    const response = await client.post('/api/todos', { title: 'Buy milk' })

    expect(response.status).toBe(HTTP_STATUS.CREATED)
    const todo = response.data.data
    expect(todo).toMatchObject({
      title: 'Buy milk',
      description: '',
      completed: false,
      priority: 'medium',
      createdAt: FIXED_NOW,
      updatedAt: FIXED_NOW,
    })
    expect(todo.id).toMatch(/[0-9a-f-]{36}/)

    const stored = JSON.parse(storage.getItem(STORAGE_KEY_TODOS))
    expect(stored).toEqual([todo])
  })

  it('applies provided description and priority', async () => {
    const { client } = createHarness()

    const response = await client.post('/api/todos', {
      title: 'Ship release',
      description: 'Tag and publish',
      priority: 'high',
    })

    expect(response.data.data).toMatchObject({
      description: 'Tag and publish',
      priority: 'high',
    })
  })

  it('accumulates multiple todos', async () => {
    const { client } = createHarness()

    await client.post('/api/todos', { title: 'First' })
    await client.post('/api/todos', { title: 'Second' })

    const response = await client.get('/api/todos')
    expect(response.data.meta.total).toBe(2)
  })

  it('rejects an empty title with 400 and issue details', async () => {
    const { client } = createHarness()

    const error = await catchError(client.post('/api/todos', { title: '' }))

    expect(error.response.status).toBe(HTTP_STATUS.BAD_REQUEST)
    expect(error.response.data.error.message).toBe('Validation failed')
    expect(error.response.data.error.details.some((d) => d.path === 'title')).toBe(true)
  })

  it('rejects an unknown priority with 400', async () => {
    const { client } = createHarness()

    const error = await catchError(
      client.post('/api/todos', { title: 'Task', priority: 'urgent' }),
    )
    expect(error.response.status).toBe(HTTP_STATUS.BAD_REQUEST)
  })

  it('rejects a missing body with 400', async () => {
    const { client } = createHarness()

    const error = await catchError(client.post('/api/todos'))
    expect(error.response.status).toBe(HTTP_STATUS.BAD_REQUEST)
  })
})

describe('GET /api/todos/:id', () => {
  it('returns the todo when it exists', async () => {
    const storage = createMemoryStorage()
    const seeded = seedTodo(storage)
    const { client } = createHarness({ storage })

    const response = await client.get(`/api/todos/${SEED_ID}`)
    expect(response.status).toBe(HTTP_STATUS.OK)
    expect(response.data.data).toEqual(seeded)
  })

  it('returns 404 for an unknown id', async () => {
    const { client } = createHarness()

    const error = await catchError(client.get('/api/todos/missing'))
    expect(error.response.status).toBe(HTTP_STATUS.NOT_FOUND)
    expect(error.response.data.error.message).toBe('Todo not found')
  })
})

describe('PUT /api/todos/:id', () => {
  it('replaces fields and bumps updatedAt', async () => {
    const storage = createMemoryStorage()
    const seeded = seedTodo(storage)
    const { client } = createHarness({ storage, now: () => LATER_NOW })

    const response = await client.put(`/api/todos/${SEED_ID}`, {
      title: 'Renamed',
      description: 'Now with detail',
      priority: 'low',
      completed: true,
    })

    expect(response.status).toBe(HTTP_STATUS.OK)
    expect(response.data.data).toMatchObject({
      id: seeded.id,
      title: 'Renamed',
      description: 'Now with detail',
      priority: 'low',
      completed: true,
      createdAt: FIXED_NOW,
      updatedAt: LATER_NOW,
    })
  })

  it('returns 404 for an unknown id', async () => {
    const { client } = createHarness()

    const error = await catchError(
      client.put('/api/todos/missing', {
        title: 'X',
        description: '',
        priority: 'low',
        completed: false,
      }),
    )
    expect(error.response.status).toBe(HTTP_STATUS.NOT_FOUND)
  })

  it('returns 400 for an invalid title', async () => {
    const storage = createMemoryStorage()
    seedTodo(storage)
    const { client } = createHarness({ storage })

    const error = await catchError(
      client.put(`/api/todos/${SEED_ID}`, {
        title: '',
        description: '',
        priority: 'low',
        completed: false,
      }),
    )
    expect(error.response.status).toBe(HTTP_STATUS.BAD_REQUEST)
  })

  it('returns 400 when the completed flag is missing', async () => {
    const storage = createMemoryStorage()
    seedTodo(storage)
    const { client } = createHarness({ storage })

    const error = await catchError(
      client.put(`/api/todos/${SEED_ID}`, {
        title: 'X',
        description: '',
        priority: 'low',
      }),
    )
    expect(error.response.status).toBe(HTTP_STATUS.BAD_REQUEST)
  })
})

describe('PATCH /api/todos/:id', () => {
  it('toggles completed while preserving other fields', async () => {
    const storage = createMemoryStorage()
    const seeded = seedTodo(storage, { title: 'Keep me', priority: 'high' })
    const { client } = createHarness({ storage })

    const response = await client.patch(`/api/todos/${SEED_ID}`, {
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
    seedTodo(storage)
    const { client } = createHarness({ storage })

    const response = await client.patch(`/api/todos/${SEED_ID}`, {
      title: 'Renamed',
    })
    expect(response.data.data.title).toBe('Renamed')
    expect(response.data.data.completed).toBe(false)
  })

  it('returns 404 for an unknown id', async () => {
    const { client } = createHarness()

    const error = await catchError(
      client.patch('/api/todos/missing', { completed: true }),
    )
    expect(error.response.status).toBe(HTTP_STATUS.NOT_FOUND)
  })

  it('returns 400 for an invalid patch field', async () => {
    const storage = createMemoryStorage()
    seedTodo(storage)
    const { client } = createHarness({ storage })

    const error = await catchError(
      client.patch(`/api/todos/${SEED_ID}`, { completed: 'yes' }),
    )
    expect(error.response.status).toBe(HTTP_STATUS.BAD_REQUEST)
  })
})

describe('DELETE /api/todos/:id', () => {
  it('removes the todo and returns 204', async () => {
    const storage = createMemoryStorage()
    seedTodo(storage)
    const { client } = createHarness({ storage })

    const response = await client.delete(`/api/todos/${SEED_ID}`)

    expect(response.status).toBe(HTTP_STATUS.NO_CONTENT)
    expect(JSON.parse(storage.getItem(STORAGE_KEY_TODOS))).toEqual([])
  })

  it('keeps the remaining todos intact', async () => {
    const storage = createMemoryStorage()
    const base = seedTodo(storage)
    seedTodos(storage, [{ ...base, id: 'a' }, { ...base, id: 'b' }])
    const { client } = createHarness({ storage })

    await client.delete('/api/todos/a')

    const response = await client.get('/api/todos')
    expect(response.data.data.map((todo) => todo.id)).toEqual(['b'])
  })

  it('returns 404 for an unknown id', async () => {
    const { client } = createHarness()

    const error = await catchError(client.delete('/api/todos/missing'))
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

    const error = await catchError(client.delete('/api/todos'))
    expect(error.response.status).toBe(HTTP_STATUS.NOT_FOUND)
  })
})
