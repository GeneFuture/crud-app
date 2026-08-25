import { useContext } from 'react'
import { TaskContext } from '../context/TaskContext'

/**
 * Reads the TaskContext.
 * Must be called inside a `<TaskProvider>`.
 *
 * @returns {{
 *   tasks: Array<{ id: string, title: string, completed: boolean, createdAt: string }>,
 *   isLoading: boolean,
 *   error: string | null,
 *   loadTasks: () => Promise<void>,
 *   addTask: (title: string) => Promise<object>,
 *   updateTask: (id: string, updates: object) => Promise<object>,
 *   deleteTask: (id: string) => Promise<void>,
 *   clearCompleted: () => Promise<void>,
 * }}
 */
export function useTasks() {
  const context = useContext(TaskContext)
  if (!context) {
    throw new Error('useTasks must be used within a TaskProvider')
  }
  return context
}
