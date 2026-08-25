import { apiClient } from './client.js'

/**
 * Repository-style CRUD facade over the todo REST endpoints.
 *
 * @param {import('axios').AxiosInstance} [client]
 */
export function createTodoApi(client = apiClient) {
  return {
    /** @returns {Promise<import('../schemas/todoSchema.js').Todo[]>} */
    async list() {
      const { data } = await client.get('/todos')
      return data.data
    },

    async get(id) {
      const { data } = await client.get(`/todos/${id}`)
      return data.data
    },

    async create(input) {
      const { data } = await client.post('/todos', input)
      return data.data
    },

    async replace(id, input) {
      const { data } = await client.put(`/todos/${id}`, input)
      return data.data
    },

    async patch(id, patch) {
      const { data } = await client.patch(`/todos/${id}`, patch)
      return data.data
    },

    async remove(id) {
      await client.delete(`/todos/${id}`)
    },
  }
}

export const todoApi = createTodoApi()
