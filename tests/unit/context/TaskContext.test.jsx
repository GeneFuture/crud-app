import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { TaskProvider } from '../../../src/context/TaskContext'
import { useTasks } from '../../../src/hooks/useTasks'

vi.mock('../../../src/services/taskService.js', () => ({
  getTasks: vi.fn(),
  createTask: vi.fn(),
  updateTask: vi.fn(),
  deleteTask: vi.fn(),
}))

const taskService = await import('../../../src/services/taskService.js')

const TASK_A = { id: 'a', title: 'Task A', completed: false, createdAt: '2024-01-01T00:00:00.000Z' }
const TASK_B = { id: 'b', title: 'Task B', completed: true, createdAt: '2024-01-02T00:00:00.000Z' }
const TASK_C = { id: 'c', title: 'Task C', completed: false, createdAt: '2024-01-03T00:00:00.000Z' }

/** Resolves / rejects on demand — lets tests assert intermediate state. */
function createDeferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

/**
 * Renders a consumer that surfaces hook values via data-testid attributes
 * and click handlers for each operation.
 */
function TestConsumer() {
  const { tasks, isLoading, error, loadTasks, addTask, updateTask, deleteTask, clearCompleted } =
    useTasks()

  return (
    <div>
      <span data-testid="loading">{String(isLoading)}</span>
      <span data-testid="error">{error ?? ''}</span>
      <span data-testid="task-count">{tasks.length}</span>
      <span data-testid="tasks">{JSON.stringify(tasks)}</span>
      <button type="button" data-testid="load-btn" onClick={() => void loadTasks()}>
        Load
      </button>
      <button
        type="button"
        data-testid="add-btn"
        onClick={() => void addTask('New task')}
      >
        Add
      </button>
      <button
        type="button"
        data-testid="update-btn"
        onClick={() => void updateTask('a', { title: 'Updated A' })}
      >
        Update
      </button>
      <button
        type="button"
        data-testid="delete-btn"
        onClick={() => void deleteTask('a')}
      >
        Delete
      </button>
      <button
        type="button"
        data-testid="clear-btn"
        onClick={() => void clearCompleted()}
      >
        Clear completed
      </button>
    </div>
  )
}

function renderWithProvider() {
  return render(
    <TaskProvider>
      <TestConsumer />
    </TaskProvider>,
  )
}

function readTasks() {
  return JSON.parse(screen.getByTestId('tasks').textContent)
}

describe('TaskContext + useTasks', () => {
  it('loadTasks: isLoading toggles false → true → false and tasks are populated', async () => {
    const deferred = createDeferred()
    taskService.getTasks.mockReturnValue(deferred.promise)

    renderWithProvider()
    expect(screen.getByTestId('loading').textContent).toBe('false')

    act(() => {
      screen.getByTestId('load-btn').click()
    })

    await waitFor(() => {
      expect(screen.getByTestId('loading').textContent).toBe('true')
    })

    await act(async () => {
      deferred.resolve([TASK_A, TASK_C])
    })

    await waitFor(() => {
      expect(screen.getByTestId('loading').textContent).toBe('false')
    })

    expect(readTasks()).toEqual([TASK_A, TASK_C])
    expect(screen.getByTestId('error').textContent).toBe('')
  })

  it('loadTasks failure: error is a friendly string and isLoading resets to false', async () => {
    taskService.getTasks.mockRejectedValue(new Error('boom'))

    renderWithProvider()

    await act(async () => {
      screen.getByTestId('load-btn').click()
      // Allow the rejected promise to settle
      await new Promise((r) => setTimeout(r, 0))
    })

    await waitFor(() => {
      expect(screen.getByTestId('loading').textContent).toBe('false')
    })

    const errorMessage = screen.getByTestId('error').textContent
    expect(errorMessage).toBeTruthy()
    expect(errorMessage).toBe('Unexpected error — please try again')
    // tasks should remain empty (initial state preserved on failure)
    expect(readTasks()).toEqual([])
  })

  it('addTask: appends task and preserves immutability of previous array', async () => {
    taskService.getTasks.mockResolvedValue([TASK_A])
    taskService.createTask.mockResolvedValue({ id: 'new', title: 'New task', completed: false, createdAt: '2024-02-01T00:00:00.000Z' })

    renderWithProvider()

    await act(async () => {
      screen.getByTestId('load-btn').click()
      await new Promise((r) => setTimeout(r, 0))
    })

    await waitFor(() => {
      expect(screen.getByTestId('task-count').textContent).toBe('1')
    })

    const tasksBeforeAdd = readTasks()

    await act(async () => {
      screen.getByTestId('add-btn').click()
      await new Promise((r) => setTimeout(r, 0))
    })

    await waitFor(() => {
      expect(screen.getByTestId('task-count').textContent).toBe('2')
    })

    // Old snapshot was not mutated
    expect(tasksBeforeAdd).toHaveLength(1)
    expect(tasksBeforeAdd[0]).toEqual(TASK_A)

    const tasksAfterAdd = readTasks()
    expect(tasksAfterAdd).toHaveLength(2)
    expect(tasksAfterAdd[1]).toEqual({ id: 'new', title: 'New task', completed: false, createdAt: '2024-02-01T00:00:00.000Z' })
  })

  it('updateTask: replaces the matching task by id', async () => {
    taskService.getTasks.mockResolvedValue([TASK_A, TASK_B])
    const updatedTask = { ...TASK_A, title: 'Updated A' }
    taskService.updateTask.mockResolvedValue(updatedTask)

    renderWithProvider()

    await act(async () => {
      screen.getByTestId('load-btn').click()
      await new Promise((r) => setTimeout(r, 0))
    })

    await waitFor(() => {
      expect(screen.getByTestId('task-count').textContent).toBe('2')
    })

    await act(async () => {
      screen.getByTestId('update-btn').click()
      await new Promise((r) => setTimeout(r, 0))
    })

    const updated = readTasks()
    expect(updated.find((t) => t.id === 'a').title).toBe('Updated A')
    expect(updated.find((t) => t.id === 'b')).toEqual(TASK_B)
  })

  it('deleteTask: removes the task by id', async () => {
    taskService.getTasks.mockResolvedValue([TASK_A, TASK_B])
    taskService.deleteTask.mockResolvedValue(undefined)

    renderWithProvider()

    await act(async () => {
      screen.getByTestId('load-btn').click()
      await new Promise((r) => setTimeout(r, 0))
    })

    await waitFor(() => {
      expect(screen.getByTestId('task-count').textContent).toBe('2')
    })

    await act(async () => {
      screen.getByTestId('delete-btn').click()
      await new Promise((r) => setTimeout(r, 0))
    })

    const afterDelete = readTasks()
    expect(afterDelete).toHaveLength(1)
    expect(afterDelete[0]).toEqual(TASK_B)
  })

  it('clearCompleted: removes only completed tasks', async () => {
    taskService.getTasks.mockResolvedValue([TASK_A, TASK_B, TASK_C])
    taskService.deleteTask.mockResolvedValue(undefined)

    renderWithProvider()

    await act(async () => {
      screen.getByTestId('load-btn').click()
      await new Promise((r) => setTimeout(r, 0))
    })

    await waitFor(() => {
      expect(screen.getByTestId('task-count').textContent).toBe('3')
    })

    await act(async () => {
      screen.getByTestId('clear-btn').click()
      await new Promise((r) => setTimeout(r, 0))
    })

    const afterClear = readTasks()
    expect(afterClear).toHaveLength(2)
    expect(afterClear.every((t) => !t.completed)).toBe(true)
    expect(afterClear.map((t) => t.id)).toEqual(['a', 'c'])
    // Service was called once for the completed task (TASK_B)
    expect(taskService.deleteTask).toHaveBeenCalledWith('b')
  })

  it('mutation failure: promise rejects and state remains unchanged', async () => {
    taskService.getTasks.mockResolvedValue([TASK_A])
    taskService.createTask.mockRejectedValue(new Error('create failed'))

    function Wrapper({ children }) {
      return <TaskProvider>{children}</TaskProvider>
    }

    const { result } = renderHook(() => useTasks(), { wrapper: Wrapper })

    await act(async () => {
      await result.current.loadTasks()
    })

    expect(result.current.tasks).toHaveLength(1)

    // addTask rejects and leaves state untouched
    await expect(result.current.addTask('New task')).rejects.toThrow('create failed')

    expect(result.current.tasks).toHaveLength(1)
    expect(result.current.tasks[0]).toEqual(TASK_A)
  })

  it('useTasks outside TaskProvider: throws the required error', () => {
    // Suppress React error-boundary noise from the uncaught render error
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    function Orphan() {
      useTasks()
      return null
    }

    expect(() => render(<Orphan />)).toThrow(
      'useTasks must be used within a TaskProvider',
    )

    consoleSpy.mockRestore()
  })
})
