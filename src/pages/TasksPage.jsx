import { useEffect, useMemo, useState } from 'react'
import { toast } from 'react-toastify'
import { TaskForm } from '../components/TaskForm.jsx'
import { TaskList } from '../components/TaskList.jsx'
import { SearchBar } from '../components/SearchBar.jsx'
import { useTasks } from '../hooks/useTasks.js'
import { APP_NAME } from '../lib/constants.js'

const EMPTY_STATE_NO_TASKS = 'No tasks yet. Add one above.'
const EMPTY_STATE_NO_MATCH = 'No tasks match your search.'

/**
 * Filters tasks by a search query using case-insensitive substring matching.
 *
 * @param {Array<{ id: string, title: string, completed: boolean, createdAt: string }>} tasks
 * @param {string} query
 * @returns {Array<{ id: string, title: string, completed: boolean, createdAt: string }>}
 */
function filterTasksByQuery(tasks, query) {
  const normalized = query.trim().toLowerCase()
  if (normalized.length === 0) {
    return tasks
  }
  return tasks.filter((task) => task.title.toLowerCase().includes(normalized))
}

/**
 * Main tasks page — loads tasks on mount, provides search filtering,
 * and orchestrates all task-related UI components.
 */
export function TasksPage() {
  const { tasks, isLoading, error, loadTasks, clearCompleted } = useTasks()
  const [query, setQuery] = useState('')

  useEffect(() => {
    loadTasks()
  }, [loadTasks])

  const filtered = useMemo(
    () => filterTasksByQuery(tasks, query),
    [tasks, query],
  )

  const hasCompletedTasks = useMemo(
    () => tasks.some((task) => task.completed),
    [tasks],
  )

  /**
   * Handles clearing all completed tasks with error feedback.
   */
  async function handleClearCompleted() {
    try {
      await clearCompleted()
      toast.success('Completed tasks cleared')
    } catch (clearError) {
      const message =
        clearError instanceof Error
          ? clearError.message
          : 'Failed to clear completed tasks'
      toast.error(message)
    }
  }

  if (isLoading) {
    return (
      <div className="app-shell">
        <header className="app-header">
          <h1>{APP_NAME}</h1>
        </header>
        <main className="app-main">
          <p className="loading-indicator" role="status">
            Loading...
          </p>
        </main>
      </div>
    )
  }

  if (error) {
    return (
      <div className="app-shell">
        <header className="app-header">
          <h1>{APP_NAME}</h1>
        </header>
        <main className="app-main">
          <div className="error-banner">
            <span>{error}</span>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={loadTasks}
            >
              Retry
            </button>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <h1>{APP_NAME}</h1>
      </header>
      <main className="app-main">
        <TaskForm />

        <div className="task-toolbar">
          <SearchBar value={query} onChange={setQuery} />
          {hasCompletedTasks && (
            <button
              type="button"
              className="btn btn--ghost"
              onClick={handleClearCompleted}
            >
              Clear completed
            </button>
          )}
        </div>

        {tasks.length === 0 ? (
          <div className="empty-state">
            <p>{EMPTY_STATE_NO_TASKS}</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <p>{EMPTY_STATE_NO_MATCH}</p>
          </div>
        ) : (
          <TaskList tasks={filtered} />
        )}
      </main>
    </div>
  )
}
