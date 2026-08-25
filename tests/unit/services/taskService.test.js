import { beforeEach, describe, expect, it } from 'vitest'
import { ApiError, toApiError } from '../../../src/api/errors.js'
import { createApiClient } from '../../../src/api/client.js'
import { createMemoryStorage } from '../../helpers/createMemoryStorage.js'

/**
 * Creates a fresh api client with a memory storage backend and zero delay,
 * then re-implements the service functions against that client,
 * wrapping errors through toApiError just like the real taskService.
 */
function createServiceHarness() {
  const storage = createMemoryStorage()
  const client = createApiClient({ storage, delayMs: 0, jitterMs: 0 })

  async function getTasks() {
    try {
      const response = await client.get('/tasks')
      return response.data.data
    } catch (error) {
      throw toApiError(error)
    }
  }

  async function createTask(title) {
    try {
      const response = await client.post('/tasks', { title })
      return response.data.data
    } catch (error) {
      throw toApiError(error)
    }
  }

  async function updateTask(id, updates) {
    try {
      const response = await client.patch(`/tasks/${id}`, updates)
      return response.data.data
    } catch (error) {
      throw toApiError(error)
    }
  }

  async function deleteTask(id) {
    try {
      await client.delete(`/tasks/${id}`)
    } catch (error) {
      throw toApiError(error)
    }
  }

  return { storage, getTasks, createTask, updateTask, deleteTask, client }
}

async function catchError(promise) {
  try {
    await promise
    return null
  } catch (error) {
    return error
  }
}

describe('taskService (via createApiClient)', () => {
  let harness

  beforeEach(() => {
    harness = createServiceHarness()
  })

  describe('getTasks', () => {
    it('returns seeded tasks on first call (storage was null)', async () => {
      const tasks = await harness.getTasks()
      expect(Array.isArray(tasks)).toBe(true)
      expect(tasks.length).toBeGreaterThanOrEqual(3)
    })
  })

  describe('createTask', () => {
    it('creates a task and returns it', async () => {
      const task = await harness.createTask('New task')
      expect(task).toMatchObject({
        title: 'New task',
        completed: false,
      })
      expect(task.id).toMatch(/[0-9a-f-]{36}/)
      expect(task.createdAt).toBeDefined()
    })

    it('rejects empty title with ApiError(400)', async () => {
      const error = await catchError(harness.createTask(''))
      expect(error).toBeInstanceOf(ApiError)
      expect(error.status).toBe(400)
    })
  })

  describe('updateTask', () => {
    it('toggles completed on an existing task', async () => {
      const tasks = await harness.getTasks()
      const first = tasks[0]

      const updated = await harness.updateTask(first.id, { completed: !first.completed })
      expect(updated.completed).toBe(!first.completed)
      expect(updated.id).toBe(first.id)
      expect(updated.title).toBe(first.title)
    })

    it('updates the title of an existing task', async () => {
      const tasks = await harness.getTasks()
      const first = tasks[0]

      const updated = await harness.updateTask(first.id, { title: 'Renamed' })
      expect(updated.title).toBe('Renamed')
    })

    it('rejects unknown id with ApiError(404)', async () => {
      const error = await catchError(
        harness.updateTask('00000000-0000-0000-0000-000000000000', { completed: true }),
      )
      expect(error).toBeInstanceOf(ApiError)
      expect(error.status).toBe(404)
    })
  })

  describe('deleteTask', () => {
    it('removes a task so it no longer appears in getTasks', async () => {
      const tasks = await harness.getTasks()
      const first = tasks[0]

      await harness.deleteTask(first.id)

      const remaining = await harness.getTasks()
      expect(remaining.find((t) => t.id === first.id)).toBeUndefined()
    })

    it('rejects unknown id with ApiError(404)', async () => {
      const error = await catchError(
        harness.deleteTask('00000000-0000-0000-0000-000000000000'),
      )
      expect(error).toBeInstanceOf(ApiError)
      expect(error.status).toBe(404)
    })
  })

  describe('full CRUD cycle', () => {
    it('creates, reads, updates, and deletes a task', async () => {
      // Create
      const created = await harness.createTask('Cycle task')
      expect(created.title).toBe('Cycle task')

      // Read
      const all = await harness.getTasks()
      expect(all.find((t) => t.id === created.id)).toBeDefined()

      // Update
      const updated = await harness.updateTask(created.id, {
        title: 'Updated cycle task',
        completed: true,
      })
      expect(updated.title).toBe('Updated cycle task')
      expect(updated.completed).toBe(true)

      // Delete
      await harness.deleteTask(created.id)
      const afterDelete = await harness.getTasks()
      expect(afterDelete.find((t) => t.id === created.id)).toBeUndefined()
    })
  })
})
