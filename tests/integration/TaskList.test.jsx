import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { ToastContainer } from 'react-toastify'
import { TaskProvider } from '../../src/context/TaskContext'
import { TaskList } from '../../src/components/TaskList'

vi.mock('../../src/services/taskService')

const MOCK_TASKS = [
  {
    id: 'task-1',
    title: 'Buy groceries',
    completed: false,
    createdAt: '2025-06-15T10:30:00.000Z',
  },
  {
    id: 'task-2',
    title: 'Walk the dog',
    completed: true,
    createdAt: '2025-07-20T14:00:00.000Z',
  },
  {
    id: 'task-3',
    title: 'Read a book',
    completed: false,
    createdAt: '2025-08-01T09:00:00.000Z',
  },
]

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

describe('TaskList', () => {
  it('renders a ul with task-list class', () => {
    const { container } = renderWithProviders(<TaskList tasks={MOCK_TASKS} />)

    const list = container.querySelector('ul.task-list')
    expect(list).toBeInTheDocument()
  })

  it('renders all tasks', () => {
    renderWithProviders(<TaskList tasks={MOCK_TASKS} />)

    expect(screen.getByText('Buy groceries')).toBeInTheDocument()
    expect(screen.getByText('Walk the dog')).toBeInTheDocument()
    expect(screen.getByText('Read a book')).toBeInTheDocument()
  })

  it('renders formatted dates for each task', () => {
    renderWithProviders(<TaskList tasks={MOCK_TASKS} />)

    const date1 = new Date('2025-06-15T10:30:00.000Z').toLocaleDateString(
      undefined,
      { year: 'numeric', month: 'short', day: 'numeric' },
    )
    const date2 = new Date('2025-07-20T14:00:00.000Z').toLocaleDateString(
      undefined,
      { year: 'numeric', month: 'short', day: 'numeric' },
    )
    const date3 = new Date('2025-08-01T09:00:00.000Z').toLocaleDateString(
      undefined,
      { year: 'numeric', month: 'short', day: 'numeric' },
    )

    expect(screen.getByText(date1)).toBeInTheDocument()
    expect(screen.getByText(date2)).toBeInTheDocument()
    expect(screen.getByText(date3)).toBeInTheDocument()
  })

  it('applies completed class only to completed tasks', () => {
    const { container } = renderWithProviders(<TaskList tasks={MOCK_TASKS} />)

    const items = container.querySelectorAll('.task-item')
    expect(items).toHaveLength(3)

    expect(items[0]).not.toHaveClass('task-item--completed')
    expect(items[1]).toHaveClass('task-item--completed')
    expect(items[2]).not.toHaveClass('task-item--completed')
  })

  it('renders an empty list when no tasks provided', () => {
    const { container } = renderWithProviders(<TaskList tasks={[]} />)

    const list = container.querySelector('ul.task-list')
    expect(list).toBeInTheDocument()

    const items = container.querySelectorAll('.task-item')
    expect(items).toHaveLength(0)
  })

  it('renders a list item for each task', () => {
    const { container } = renderWithProviders(<TaskList tasks={MOCK_TASKS} />)

    const items = container.querySelectorAll('li.task-item')
    expect(items).toHaveLength(MOCK_TASKS.length)
  })
})
