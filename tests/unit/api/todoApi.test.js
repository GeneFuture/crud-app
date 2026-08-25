import axios from 'axios'
import { describe, expect, it } from 'vitest'
import { createMockAdapter } from '../../../src/api/mockAdapter.js'
import { ApiError } from '../../../src/api/errors.js'
import { createTodoApi } from '../../../src/api/todoApi.js'
import { createMemoryStorage } from '../../helpers/createMemoryStorage.js'

function createApi() {
  const storage = createMemoryStorage()
  const client = axios.create({
    baseURL: '/api',
    adapter: createMockAdapter({ storage, delayMs: 0, jitterMs: 0 }),
  })
  return { api: createTodoApi(client), storage }
}

describe('todoApi', () => {
  it('lists an empty collection as an array', async () => {
    const { api } = createApi()
    expect(await api.list()).toEqual([])
  })

  it('creates a todo and returns the entity', async () => {
    const { api } = createApi()

    const created = await api.create({ title: 'Buy milk' })

    expect(created.id).toBeTruthy()
    expect(created.title).toBe('Buy milk')
    expect(await api.list()).toEqual([created])
  })

  it('gets a single todo by id', async () => {
    const { api } = createApi()
    const created = await api.create({ title: 'Find me' })

    expect(await api.get(created.id)).toEqual(created)
  })

  it('replaces a todo', async () => {
    const { api } = createApi()
    const created = await api.create({ title: 'Original' })

    const replaced = await api.replace(created.id, {
      title: 'Replaced',
      description: 'Fully',
      priority: 'high',
      completed: true,
    })

    expect(replaced.title).toBe('Replaced')
    expect(replaced.completed).toBe(true)
    expect(await api.get(created.id)).toEqual(replaced)
  })

  it('patches a todo partially', async () => {
    const { api } = createApi()
    const created = await api.create({ title: 'Toggle me' })

    const patched = await api.patch(created.id, { completed: true })

    expect(patched.completed).toBe(true)
    expect(patched.title).toBe('Toggle me')
  })

  it('removes a todo', async () => {
    const { api } = createApi()
    const created = await api.create({ title: 'Delete me' })

    await api.remove(created.id)

    expect(await api.list()).toEqual([])
  })

  it('rejects with an ApiError for a missing todo', async () => {
    const { api } = createApi()

    await expect(api.get('missing-id')).rejects.toBeInstanceOf(ApiError)
    await expect(api.get('missing-id')).rejects.toMatchObject({
      status: 404,
      message: 'Todo not found',
    })
  })

  it('rejects with an ApiError carrying validation details', async () => {
    const { api } = createApi()

    await expect(api.create({ title: '' })).rejects.toMatchObject({
      status: 400,
      message: 'Validation failed',
    })
  })
})
