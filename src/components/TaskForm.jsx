import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'react-toastify'
import { createTaskSchema } from '../schemas/taskSchema.js'
import { useTasks } from '../hooks/useTasks.js'

/**
 * Form for adding a new task.
 * Uses react-hook-form with Zod validation and the TaskContext for persistence.
 */
export function TaskForm() {
  const { addTask } = useTasks()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(createTaskSchema),
    defaultValues: { title: '' },
  })

  /**
   * Handles successful form submission.
   * @param {{ title: string }} data
   */
  async function onSubmit(data) {
    try {
      await addTask(data.title)
      toast.success('Task created')
      reset()
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to create task'
      toast.error(message)
    }
  }

  return (
    <form className="task-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="task-form__row">
        <input
          className="input"
          type="text"
          placeholder="What needs to be done?"
          aria-label="Task title"
          {...register('title')}
        />
        <button type="submit" className="btn btn--primary" disabled={isSubmitting}>
          {isSubmitting ? 'Adding…' : 'Add Task'}
        </button>
      </div>
      {errors.title && (
        <p className="field-error" role="alert">
          {errors.title.message}
        </p>
      )}
    </form>
  )
}
