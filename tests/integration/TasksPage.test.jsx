import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { TaskProvider } from '../../src/context/TaskContext.jsx'
import { TasksPage } from '../../src/pages/TasksPage.jsx'

const SEED_TASK_COUNT = 3
const SEED_TITLES = [
  'Draft release notes',
  'Review pull requests',
  'Update onboarding docs',
]
const NEW_TASK_TITLE = 'Write integration tests'
const NO_MATCH_QUERY = 'zzzznonexistent'
const NO_TASKS_MESSAGE = 'No tasks yet. Add one above.'
const NO_MATCH_MESSAGE = 'No tasks match your search.'

/**
 * Renders TasksPage inside the required TaskProvider.
 * Uses the real taskService with the mock adapter (delay = 0 in test mode).
 */
function renderTasksPage() {
  return render(
    <TaskProvider>
      <TasksPage />
    </TaskProvider>,
  )
}

/**
 * Waits for all seed tasks to be rendered in the DOM.
 */
async function waitForSeedTasks() {
  await waitFor(() => {
    for (const title of SEED_TITLES) {
      expect(screen.getByText(title)).toBeInTheDocument()
    }
  })
}

describe('TasksPage — full integration', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  describe('Initial load', () => {
    it('shows "Loading..." indicator then renders all seed tasks', async () => {
      renderTasksPage()

      expect(screen.getByRole('status')).toHaveTextContent('Loading...')

      await waitForSeedTasks()

      const taskItems = screen.getAllByRole('listitem')
      expect(taskItems).toHaveLength(SEED_TASK_COUNT)
    })
  })

  describe('Create task', () => {
    it('adds a new task via the form and it appears in the list', async () => {
      const user = userEvent.setup()
      renderTasksPage()
      await waitForSeedTasks()

      const input = screen.getByRole('textbox', { name: /task title/i })
      await user.type(input, NEW_TASK_TITLE)

      const submitButton = screen.getByRole('button', { name: /add task/i })
      await user.click(submitButton)

      await waitFor(() => {
        expect(screen.getByText(NEW_TASK_TITLE)).toBeInTheDocument()
      })

      expect(input).toHaveValue('')
    })
  })

  describe('Toggle completion', () => {
    it('applies completed class when toggling an incomplete task', async () => {
      const user = userEvent.setup()
      renderTasksPage()
      await waitForSeedTasks()

      const checkbox = screen.getByRole('checkbox', {
        name: /mark "review pull requests" as complete/i,
      })

      const taskItem = checkbox.closest('.task-item')
      expect(taskItem).not.toHaveClass('task-item--completed')

      await user.click(checkbox)

      await waitFor(() => {
        const updatedItem = screen
          .getByRole('checkbox', {
            name: /mark "review pull requests" as incomplete/i,
          })
          .closest('.task-item')
        expect(updatedItem).toHaveClass('task-item--completed')
      })
    })
  })

  describe('Search filtering', () => {
    it('filters tasks by keyword and restores on clear', async () => {
      const user = userEvent.setup()
      renderTasksPage()
      await waitForSeedTasks()

      const searchInput = screen.getByRole('searchbox', {
        name: /search tasks/i,
      })

      await user.type(searchInput, 'release')

      await waitFor(() => {
        expect(screen.getByText('Draft release notes')).toBeInTheDocument()
        expect(screen.queryByText('Review pull requests')).not.toBeInTheDocument()
        expect(screen.queryByText('Update onboarding docs')).not.toBeInTheDocument()
      })

      await user.clear(searchInput)

      await waitFor(() => {
        for (const title of SEED_TITLES) {
          expect(screen.getByText(title)).toBeInTheDocument()
        }
      })
    })

    it('shows "No tasks match your search." when query has no results', async () => {
      const user = userEvent.setup()
      renderTasksPage()
      await waitForSeedTasks()

      const searchInput = screen.getByRole('searchbox', {
        name: /search tasks/i,
      })

      await user.type(searchInput, NO_MATCH_QUERY)

      await waitFor(() => {
        expect(screen.getByText(NO_MATCH_MESSAGE)).toBeInTheDocument()
      })

      for (const title of SEED_TITLES) {
        expect(screen.queryByText(title)).not.toBeInTheDocument()
      }
    })
  })

  describe('Delete tasks', () => {
    it('deletes all tasks one by one and shows empty state', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(true)
      const user = userEvent.setup()
      renderTasksPage()
      await waitForSeedTasks()

      for (let index = 0; index < SEED_TASK_COUNT; index++) {
        const deleteButtons = screen.getAllByRole('button', { name: /^delete$/i })
        await user.click(deleteButtons[0])

        await waitFor(() => {
          expect(
            screen.queryAllByRole('button', { name: /^delete$/i }),
          ).toHaveLength(SEED_TASK_COUNT - index - 1)
        })
      }

      expect(screen.getByText(NO_TASKS_MESSAGE)).toBeInTheDocument()
    })
  })
})
