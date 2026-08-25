export const APP_NAME = 'SLAB'
export const APP_TAGLINE = 'brutally simple tasks'

export const STORAGE_KEY_TODOS = 'crud-app:todos'

export const API_BASE_URL = '/api'
export const API_DELAY_MS = 300
export const API_JITTER_MS = 200

export const TITLE_MIN_LENGTH = 1
export const TITLE_MAX_LENGTH = 200
export const DESCRIPTION_MAX_LENGTH = 2000

export const PRIORITIES = Object.freeze(['low', 'medium', 'high'])
export const DEFAULT_PRIORITY = 'medium'

export const FILTER_ALL = 'all'
export const FILTER_ACTIVE = 'active'
export const FILTER_COMPLETED = 'completed'
export const FILTERS = Object.freeze([
  FILTER_ALL,
  FILTER_ACTIVE,
  FILTER_COMPLETED,
])

export const QUERY_PARAM_FILTER = 'filter'
export const QUERY_PARAM_SEARCH = 'q'

export const ROUTES = Object.freeze({
  HOME: '/',
  TODO_LIST: '/todos',
  TODO_DETAIL: '/todos/:id',
  NOT_FOUND: '*',
})

export function todoDetailPath(id) {
  return `${ROUTES.TODO_LIST}/${id}`
}
