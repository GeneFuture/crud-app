import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ToastContainer } from 'react-toastify'
import { vi } from 'vitest'
import { TaskProvider } from '../../src/context/TaskContext.jsx'
import { TaskForm } from '../../src/components/TaskForm.jsx'
import * as taskService from '../../src/services/taskService.js'

vi.mock('../../src/services/taskService.js', () => ({
  getTasks: vi.fn().mockResolvedValue([]),
  createTask: vi.fn(),
  updateTask: vi.fn(),
  deleteTask: vi.fn(),
}))

const MOCK_TASK = {
  id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  title: 'Buy milk',
  completed: false,
  createdAt: '2026-01-01T00:00:00.000Z',
}

/**
 * Helper — renders TaskForm inside a real TaskProvider with toast support.
 */
function renderTaskForm() {
  return render(
    <TaskProvider>
      <TaskForm />
      <ToastContainer />
    </TaskProvider>,
  )
}

describe('TaskForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows "Title is required" when submitting an empty title', async () => {
    const user = userEvent.setup()
    renderTaskForm()

    const submitButton = screen.getByRole('button', { name: /add task/i })
    await user.click(submitButton)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Title is required',
    )
    expect(taskService.createTask).not.toHaveBeenCalled()
  })

  it('shows max-length error when title exceeds 100 characters', async () => {
    const user = userEvent.setup()
    renderTaskForm()

    const longTitle = 'a'.repeat(101)
    const input = screen.getByRole('textbox', { name: /task title/i })
    await user.type(input, longTitle)

    const submitButton = screen.getByRole('button', { name: /add task/i })
    await user.click(submitButton)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Title must be at most 100 characters',
    )
    expect(taskService.createTask).not.toHaveBeenCalled()
  })

  it('submits trimmed title, shows toast, and clears input on success', async () => {
    const user = userEvent.setup()
    taskService.createTask.mockResolvedValue(MOCK_TASK)

    renderTaskForm()

    const input = screen.getByRole('textbox', { name: /task title/i })
    await user.type(input, '  Buy milk  ')

    const submitButton = screen.getByRole('button', { name: /add task/i })
    await user.click(submitButton)

    await waitFor(() => {
      expect(taskService.createTask).toHaveBeenCalledWith('Buy milk')
    })

    expect(await screen.findByText('Task created')).toBeInTheDocument()
    expect(input).toHaveValue('')
  })

  it('shows error toast when addTask fails', async () => {
    const user = userEvent.setup()
    taskService.createTask.mockRejectedValue(new Error('Server is down'))

    renderTaskForm()

    const input = screen.getByRole('textbox', { name: /task title/i })
    await user.type(input, 'Valid task')

    const submitButton = screen.getByRole('button', { name: /add task/i })
    await user.click(submitButton)

    expect(await screen.findByText('Server is down')).toBeInTheDocument()
  })

  it('disables the submit button while submitting', async () => {
    const user = userEvent.setup()
    let resolveCreateTask
    taskService.createTask.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveCreateTask = resolve
        }),
    )

    renderTaskForm()

    const input = screen.getByRole('textbox', { name: /task title/i })
    await user.type(input, 'Pending task')

    const submitButton = screen.getByRole('button', { name: /add task/i })
    await user.click(submitButton)

    await waitFor(() => {
      expect(submitButton).toBeDisabled()
    })

    resolveCreateTask(MOCK_TASK)

    await waitFor(() => {
      expect(submitButton).not.toBeDisabled()
    })
  })
})
