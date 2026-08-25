import { AxiosError } from 'axios'
import {
  API_DELAY_MS,
  API_JITTER_MS,
  STORAGE_KEY_TASKS,
} from '../lib/constants.js'
import { generateId } from '../lib/id.js'
import { MOCK_TASKS } from '../data/mockTasks.js'
import {
  createTaskSchema,
  formatZodIssues,
  taskSchema,
  updateTaskSchema,
} from '../schemas/taskSchema.js'
import { HTTP_STATUS } from './errors.js'

const TASK_ROUTE_PATTERN = /^\/api\/tasks(?:\/([^/]+))?$/

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

function loadTasks(storage) {
  try {
    const raw = storage.getItem(STORAGE_KEY_TASKS)
    if (raw === null) {
      // Never initialized — seed with mock data and persist.
      const seed = MOCK_TASKS.map((task) => ({ ...task }))
      storage.setItem(STORAGE_KEY_TASKS, JSON.stringify(seed))
      return seed
    }
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    // Corrupted JSON — recover with empty list.
    return []
  }
}

function saveTasks(storage, tasks) {
  storage.setItem(STORAGE_KEY_TASKS, JSON.stringify(tasks))
}

function errorBody(status, message, details = []) {
  return { error: { status, message, details } }
}

function parseBody(config) {
  if (config.data === undefined || config.data === null || config.data === '') {
    return undefined
  }
  if (typeof config.data === 'string') {
    try {
      return JSON.parse(config.data)
    } catch {
      return undefined
    }
  }
  return config.data
}

function resolvePath(config) {
  const url = config.url ?? ''
  const base = config.baseURL ?? ''
  const absolute = /^https?:\/\//.test(url)
  if (absolute || !base) {
    return url.split('?')[0]
  }
  return `${base.replace(/\/+$/, '')}/${url.replace(/^\/+/, '')}`.split('?')[0]
}

function toAxiosError(config, response) {
  return new AxiosError(
    `Request failed with status code ${response.status}`,
    response.status >= HTTP_STATUS.INTERNAL_SERVER_ERROR
      ? AxiosError.ERR_BAD_RESPONSE
      : AxiosError.ERR_BAD_REQUEST,
    config,
    null,
    response,
  )
}

function defaultValidateStatus(status) {
  return status >= 200 && status < 300
}

/**
 * Creates a custom axios adapter that simulates a REST backend for tasks.
 *
 * Every dependency (storage, delay, clock) is injectable so tests can run
 * deterministically without timers or a real localStorage.
 *
 * @param {object} [options]
 * @param {Storage} [options.storage] - Persistence backend (defaults to localStorage).
 * @param {number} [options.delayMs] - Base simulated latency.
 * @param {number} [options.jitterMs] - Extra random latency.
 * @param {() => string} [options.now] - ISO-8601 timestamp source.
 * @returns {import('axios').AxiosAdapter}
 */
export function createMockAdapter({
  storage = globalThis.localStorage,
  delayMs = API_DELAY_MS,
  jitterMs = API_JITTER_MS,
  now = () => new Date().toISOString(),
} = {}) {
  function validationFailure(result) {
    return {
      status: HTTP_STATUS.BAD_REQUEST,
      statusText: 'Bad Request',
      data: errorBody(
        HTTP_STATUS.BAD_REQUEST,
        'Validation failed',
        formatZodIssues(result.error.issues),
      ),
    }
  }

  function notFound(message) {
    return {
      status: HTTP_STATUS.NOT_FOUND,
      statusText: 'Not Found',
      data: errorBody(HTTP_STATUS.NOT_FOUND, message),
    }
  }

  function findTask(tasks, id) {
    return tasks.find((task) => task.id === id)
  }

  function handleList() {
    const tasks = loadTasks(storage)
    return {
      status: HTTP_STATUS.OK,
      statusText: 'OK',
      data: { data: tasks, meta: { total: tasks.length } },
    }
  }

  function handleCreate(body) {
    const result = createTaskSchema.safeParse(body)
    if (!result.success) {
      return validationFailure(result)
    }
    const candidate = {
      id: generateId(),
      title: result.data.title,
      completed: false,
      createdAt: now(),
    }
    const entity = taskSchema.parse(candidate)
    const tasks = loadTasks(storage)
    saveTasks(storage, [...tasks, entity])
    return {
      status: HTTP_STATUS.CREATED,
      statusText: 'Created',
      data: { data: entity },
    }
  }

  function handlePatch(id, body) {
    const result = updateTaskSchema.safeParse(body)
    if (!result.success) {
      return validationFailure(result)
    }
    const tasks = loadTasks(storage)
    const existing = findTask(tasks, id)
    if (!existing) {
      return notFound('Task not found')
    }
    const candidate = { ...existing, ...result.data }
    const entity = taskSchema.parse(candidate)
    saveTasks(storage, tasks.map((task) => (task.id === id ? entity : task)))
    return { status: HTTP_STATUS.OK, statusText: 'OK', data: { data: entity } }
  }

  function handleDelete(id) {
    const tasks = loadTasks(storage)
    if (!findTask(tasks, id)) {
      return notFound('Task not found')
    }
    saveTasks(
      storage,
      tasks.filter((task) => task.id !== id),
    )
    return { status: HTTP_STATUS.NO_CONTENT, statusText: 'No Content', data: '' }
  }

  return async function mockAdapter(config) {
    if (delayMs > 0 || jitterMs > 0) {
      await sleep(delayMs + Math.random() * jitterMs)
    }

    const method = (config.method ?? 'get').toUpperCase()
    const match = TASK_ROUTE_PATTERN.exec(resolvePath(config))

    let outcome
    if (!match) {
      outcome = notFound('Not found')
    } else {
      const id = match[1]
      const body = parseBody(config)
      if (id === undefined) {
        if (method === 'GET') outcome = handleList()
        else if (method === 'POST') outcome = handleCreate(body)
      } else if (method === 'PATCH') outcome = handlePatch(id, body)
      else if (method === 'DELETE') outcome = handleDelete(id)

      if (!outcome) {
        outcome = notFound('Not found')
      }
    }

    const response = {
      data: outcome.data ?? '',
      status: outcome.status,
      statusText: outcome.statusText,
      headers: { 'content-type': 'application/json' },
      config,
    }

    const validateStatus = config.validateStatus ?? defaultValidateStatus
    if (validateStatus(response.status)) {
      return response
    }
    throw toAxiosError(config, response)
  }
}
