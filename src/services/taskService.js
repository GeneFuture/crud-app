import { apiClient } from '../api/client.js'
import { toApiError } from '../api/errors.js'

/**
 * Fetches all tasks from the API.
 *
 * @returns {Promise<object[]>} Array of task entities.
 */
export async function getTasks() {
  try {
    const response = await apiClient.get('/tasks')
    return response.data.data
  } catch (error) {
    throw toApiError(error)
  }
}

/**
 * Creates a new task with the given title.
 *
 * @param {string} title - The task title (1–100 characters after trimming).
 * @returns {Promise<object>} The created task entity.
 */
export async function createTask(title) {
  try {
    const response = await apiClient.post('/tasks', { title })
    return response.data.data
  } catch (error) {
    throw toApiError(error)
  }
}

/**
 * Partially updates an existing task.
 *
 * @param {string} id - The task UUID.
 * @param {{ title?: string, completed?: boolean }} updates - Fields to update.
 * @returns {Promise<object>} The updated task entity.
 */
export async function updateTask(id, updates) {
  try {
    const response = await apiClient.patch(`/tasks/${id}`, updates)
    return response.data.data
  } catch (error) {
    throw toApiError(error)
  }
}

/**
 * Deletes a task by id.
 *
 * @param {string} id - The task UUID.
 * @returns {Promise<void>}
 */
export async function deleteTask(id) {
  try {
    await apiClient.delete(`/tasks/${id}`)
  } catch (error) {
    throw toApiError(error)
  }
}
