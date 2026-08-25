import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useEffect } from 'react'
import { ToastContainer } from 'react-toastify'
import { TaskProvider } from '../../src/context/TaskContext'
import { TaskItem } from '../../src/components/TaskItem'
import { TaskList } from '../../src/components/TaskList'
import { useTasks } from '../../src/hooks/useTasks'
import * as taskService from '../../src/services/taskService'

vi.mock('../../src/services/taskService')

const MOCK_TASK = Object.freeze({
  id: 'task-1',
  title: 'Buy groceries',
  completed: false,
  createdAt: '2025-06-15T10:30:00.000Z',
})

const MOCK_COMPLETED_TASK = Object.freeze({
  id: 'task-2',
  title: 'Walk the dog',
  completed: true,
  createdAt: '2025-07-20T14:00:00.000Z',
})

/**
 * Test-only component that loads tasks from context and renders TaskList.
 */
function TestApp() {
  const { tasks, loadTasks } = useTasks()
  useEffect(() => {
    loadTasks()
  }, [loadTasks])
  return <TaskList tasks={tasks} />
}

/**
 * Wraps a component with TaskProvider and ToastContainer for testing.
 *
 * @param {import('react').ReactElement} ui
 * @returns {import('@testing-library/react').RenderResult}
 */
function renderWithProviders(ui) {
  return render(
    <TaskProvider>
      <ToastContainer />
      {ui}
    </TaskProvider>,
  )
}

describe('TaskItem', () => {
  const user = userEvent.setup()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders the title and formatted date', () => {
    renderWithProviders(<TaskItem task={MOCK_TASK} />)

    expect(screen.getByText('Buy groceries')).toBeInTheDocument()

    const expectedDate = new Date('2025-06-15T10:30:00.000Z').toLocaleDateString(
      undefined,
      { year: 'numeric', month: 'short', day: 'numeric' },
    )
    expect(screen.getByText(expectedDate)).toBeInTheDocument()
  })

  it('applies task-item--completed class when task is completed', () => {
    const { container } = renderWithProviders(
      <TaskItem task={MOCK_COMPLETED_TASK} />,
    )

    const listItem = container.querySelector('.task-item')
    expect(listItem).toHaveClass('task-item--completed')
  })

  it('does not apply task-item--completed class when task is not completed', () => {
    const { container } = renderWithProviders(<TaskItem task={MOCK_TASK} />)

    const listItem = container.querySelector('.task-item')
    expect(listItem).not.toHaveClass('task-item--completed')
  })

  it('calls updateTask and shows toast when checkbox is toggled', async () => {
    const updatedTask = { ...MOCK_TASK, completed: true }
    vi.mocked(taskService.updateTask).mockResolvedValueOnce(updatedTask)

    renderWithProviders(<TaskItem task={MOCK_TASK} />)

    const checkbox = screen.getByRole('checkbox')
    await user.click(checkbox)

    expect(taskService.updateTask).toHaveBeenCalledWith('task-1', {
      completed: true,
    })

    const toastMessage = await screen.findByText('Task updated')
    expect(toastMessage).toBeInTheDocument()
  })

  it('shows error toast when toggle fails', async () => {
    vi.mocked(taskService.updateTask).mockRejectedValueOnce(
      new Error('Network error'),
    )

    renderWithProviders(<TaskItem task={MOCK_TASK} />)

    const checkbox = screen.getByRole('checkbox')
    await user.click(checkbox)

    const toastMessage = await screen.findByText('Network error')
    expect(toastMessage).toBeInTheDocument()
  })

  describe('inline editing', () => {
    it('enters edit mode, saves new title, and calls updateTask', async () => {
      const updatedTask = { ...MOCK_TASK, title: 'Buy organic groceries' }
      vi.mocked(taskService.getTasks).mockResolvedValueOnce([MOCK_TASK])
      vi.mocked(taskService.updateTask).mockResolvedValueOnce(updatedTask)

      renderWithProviders(<TestApp />)

      await screen.findByText('Buy groceries')

      const editButton = screen.getByRole('button', { name: 'Edit' })
      await user.click(editButton)

      const editInput = screen.getByLabelText('Edit task title')
      expect(editInput).toBeInTheDocument()

      await user.clear(editInput)
      await user.type(editInput, 'Buy organic groceries')

      const saveButton = screen.getByRole('button', { name: 'Save' })
      await user.click(saveButton)

      expect(taskService.updateTask).toHaveBeenCalledWith('task-1', {
        title: 'Buy organic groceries',
      })

      const toastMessage = await screen.findByText('Task updated')
      expect(toastMessage).toBeInTheDocument()

      expect(screen.getByText('Buy organic groceries')).toBeInTheDocument()
    })

    it('submits on Enter key', async () => {
      const updatedTask = { ...MOCK_TASK, title: 'Updated via Enter' }
      vi.mocked(taskService.updateTask).mockResolvedValueOnce(updatedTask)

      renderWithProviders(<TaskItem task={MOCK_TASK} />)

      await user.click(screen.getByRole('button', { name: 'Edit' }))

      const editInput = screen.getByLabelText('Edit task title')
      await user.clear(editInput)
      await user.type(editInput, 'Updated via Enter{Enter}')

      expect(taskService.updateTask).toHaveBeenCalledWith('task-1', {
        title: 'Updated via Enter',
      })
    })

    it('cancels on Escape key and restores original title', async () => {
      renderWithProviders(<TaskItem task={MOCK_TASK} />)

      await user.click(screen.getByRole('button', { name: 'Edit' }))

      const editInput = screen.getByLabelText('Edit task title')
      await user.clear(editInput)
      await user.type(editInput, 'Some new title')
      await user.keyboard('{Escape}')

      expect(taskService.updateTask).not.toHaveBeenCalled()
      expect(screen.getByText('Buy groceries')).toBeInTheDocument()
      expect(screen.queryByLabelText('Edit task title')).not.toBeInTheDocument()
    })

    it('shows error and does not call service when title is empty', async () => {
      renderWithProviders(<TaskItem task={MOCK_TASK} />)

      await user.click(screen.getByRole('button', { name: 'Edit' }))

      const editInput = screen.getByLabelText('Edit task title')
      await user.clear(editInput)

      await user.click(screen.getByRole('button', { name: 'Save' }))

      expect(taskService.updateTask).not.toHaveBeenCalled()

      const errorMessage = await screen.findByText('Title cannot be empty')
      expect(errorMessage).toBeInTheDocument()
    })

    it('shows error and does not call service when title exceeds max length', async () => {
      const longTitle = 'a'.repeat(101)

      renderWithProviders(<TaskItem task={MOCK_TASK} />)

      await user.click(screen.getByRole('button', { name: 'Edit' }))

      const editInput = screen.getByLabelText('Edit task title')
      await user.clear(editInput)
      await user.type(editInput, longTitle)

      await user.click(screen.getByRole('button', { name: 'Save' }))

      expect(taskService.updateTask).not.toHaveBeenCalled()

      const errorMessage = await screen.findByText(
        'Title cannot exceed 100 characters',
      )
      expect(errorMessage).toBeInTheDocument()
    })

    it('cancels edit and restores original title via Cancel button', async () => {
      renderWithProviders(<TaskItem task={MOCK_TASK} />)

      await user.click(screen.getByRole('button', { name: 'Edit' }))

      const editInput = screen.getByLabelText('Edit task title')
      await user.clear(editInput)
      await user.type(editInput, 'New title that should be cancelled')

      await user.click(screen.getByRole('button', { name: 'Cancel' }))

      expect(taskService.updateTask).not.toHaveBeenCalled()
      expect(screen.getByText('Buy groceries')).toBeInTheDocument()
      expect(screen.queryByLabelText('Edit task title')).not.toBeInTheDocument()
    })
  })

  describe('delete', () => {
    it('deletes task when confirm returns true', async () => {
      vi.stubGlobal('confirm', vi.fn().mockReturnValue(true))
      vi.mocked(taskService.deleteTask).mockResolvedValueOnce(undefined)

      renderWithProviders(<TaskItem task={MOCK_TASK} />)

      await user.click(screen.getByRole('button', { name: 'Delete' }))

      expect(window.confirm).toHaveBeenCalledWith(
        expect.stringContaining('Buy groceries'),
      )
      expect(taskService.deleteTask).toHaveBeenCalledWith('task-1')

      const toastMessage = await screen.findByText('Task deleted')
      expect(toastMessage).toBeInTheDocument()

      vi.unstubAllGlobals()
    })

    it('does not delete task when confirm returns false', async () => {
      vi.stubGlobal('confirm', vi.fn().mockReturnValue(false))

      renderWithProviders(<TaskItem task={MOCK_TASK} />)

      await user.click(screen.getByRole('button', { name: 'Delete' }))

      expect(taskService.deleteTask).not.toHaveBeenCalled()
      expect(screen.getByText('Buy groceries')).toBeInTheDocument()

      vi.unstubAllGlobals()
    })

    it('shows error toast when delete fails', async () => {
      vi.stubGlobal('confirm', vi.fn().mockReturnValue(true))
      vi.mocked(taskService.deleteTask).mockRejectedValueOnce(
        new Error('Delete failed'),
      )

      renderWithProviders(<TaskItem task={MOCK_TASK} />)

      await user.click(screen.getByRole('button', { name: 'Delete' }))

      const toastMessage = await screen.findByText('Delete failed')
      expect(toastMessage).toBeInTheDocument()

      vi.unstubAllGlobals()
    })
  })
})
