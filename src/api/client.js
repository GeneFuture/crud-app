import axios from 'axios'
import { API_BASE_URL } from '../lib/constants.js'
import { createMockAdapter } from './mockAdapter.js'

const isTestMode = import.meta.env.MODE === 'test'

/**
 * Creates an axios client wired to the mock backend.
 *
 * In test mode, delay and jitter default to 0 for deterministic, fast tests.
 * Swapping the mock for a real backend only requires replacing the adapter.
 *
 * @param {Parameters<typeof createMockAdapter>[0]} [adapterOptions]
 * @returns {import('axios').AxiosInstance}
 */
export function createApiClient(adapterOptions = {}) {
  const defaults = isTestMode ? { delayMs: 0, jitterMs: 0 } : {}
  return axios.create({
    baseURL: API_BASE_URL,
    adapter: createMockAdapter({ ...defaults, ...adapterOptions }),
  })
}

export const apiClient = createApiClient()
