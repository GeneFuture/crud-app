import { AxiosError } from 'axios'
import {
  API_DELAY_MS,
  API_JITTER_MS,
  STORAGE_KEY_TODOS,
} from '../lib/constants.js'
import { generateId } from '../lib/id.js'
import {
  createTodoSchema,
  formatZodIssues,
  replaceTodoSchema,
  todoSchema,
  updateTodoSchema,
} from '../schemas/todoSchema.js'
import { HTTP_STATUS } from './errors.js'

const TODO_ROUTE_PATTERN = /^\/api\/todos(?:\/([^/]+))?$/

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

function loadTodos(storage) {
  try {
    const raw = storage.getItem(STORAGE_KEY_TODOS)
    if (!raw) {
      return []
    }
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveTodos(storage, todos) {
  storage.setItem(STORAGE_KEY_TODOS, JSON.stringify(todos))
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
 * Creates a custom axios adapter that simulates a REST backend for todos.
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

  function findTodo(todos, id) {
    return todos.find((todo) => todo.id === id)
  }

  function handleList() {
    const todos = loadTodos(storage)
    return {
      status: HTTP_STATUS.OK,
      statusText: 'OK',
      data: { data: todos, meta: { total: todos.length } },
    }
  }

  function handleCreate(body) {
    const result = createTodoSchema.safeParse(body)
    if (!result.success) {
      return validationFailure(result)
    }
    const timestamp = now()
    const candidate = {
      id: generateId(),
      completed: false,
      createdAt: timestamp,
      updatedAt: timestamp,
      ...result.data,
    }
    const entity = todoSchema.parse(candidate)
    saveTodos(storage, [...loadTodos(storage), entity])
    return {
      status: HTTP_STATUS.CREATED,
      statusText: 'Created',
      data: { data: entity },
    }
  }

  function handleGetOne(id) {
    const todo = findTodo(loadTodos(storage), id)
    if (!todo) {
      return notFound('Todo not found')
    }
    return { status: HTTP_STATUS.OK, statusText: 'OK', data: { data: todo } }
  }

  function handleReplace(id, body) {
    const result = replaceTodoSchema.safeParse(body)
    if (!result.success) {
      return validationFailure(result)
    }
    const todos = loadTodos(storage)
    const existing = findTodo(todos, id)
    if (!existing) {
      return notFound('Todo not found')
    }
    const candidate = { ...existing, ...result.data, updatedAt: now() }
    const entity = todoSchema.parse(candidate)
    saveTodos(storage, todos.map((todo) => (todo.id === id ? entity : todo)))
    return { status: HTTP_STATUS.OK, statusText: 'OK', data: { data: entity } }
  }

  function handlePatch(id, body) {
    const result = updateTodoSchema.safeParse(body)
    if (!result.success) {
      return validationFailure(result)
    }
    const todos = loadTodos(storage)
    const existing = findTodo(todos, id)
    if (!existing) {
      return notFound('Todo not found')
    }
    const candidate = { ...existing, ...result.data, updatedAt: now() }
    const entity = todoSchema.parse(candidate)
    saveTodos(storage, todos.map((todo) => (todo.id === id ? entity : todo)))
    return { status: HTTP_STATUS.OK, statusText: 'OK', data: { data: entity } }
  }

  function handleDelete(id) {
    const todos = loadTodos(storage)
    if (!findTodo(todos, id)) {
      return notFound('Todo not found')
    }
    saveTodos(
      storage,
      todos.filter((todo) => todo.id !== id),
    )
    return { status: HTTP_STATUS.NO_CONTENT, statusText: 'No Content', data: '' }
  }

  return async function mockAdapter(config) {
    if (delayMs > 0 || jitterMs > 0) {
      await sleep(delayMs + Math.random() * jitterMs)
    }

    const method = (config.method ?? 'get').toUpperCase()
    const match = TODO_ROUTE_PATTERN.exec(resolvePath(config))

    let outcome
    if (!match) {
      outcome = notFound('Not found')
    } else {
      const id = match[1]
      const body = parseBody(config)
      if (id === undefined) {
        if (method === 'GET') outcome = handleList()
        else if (method === 'POST') outcome = handleCreate(body)
      } else if (method === 'GET') outcome = handleGetOne(id)
      else if (method === 'PUT') outcome = handleReplace(id, body)
      else if (method === 'PATCH') outcome = handlePatch(id, body)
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
