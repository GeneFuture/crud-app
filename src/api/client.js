import axios from 'axios'
import { API_BASE_URL } from '../lib/constants.js'
import { createMockAdapter } from './mockAdapter.js'

/**
 * Creates an axios client wired to the mock backend.
 *
 * Swapping the mock for a real backend only requires replacing the adapter.
 *
 * @param {Parameters<typeof createMockAdapter>[0]} [adapterOptions]
 * @returns {import('axios').AxiosInstance}
 */
export function createApiClient(adapterOptions = {}) {
  return axios.create({
    baseURL: API_BASE_URL,
    adapter: createMockAdapter(adapterOptions),
  })
}

export const apiClient = createApiClient()
