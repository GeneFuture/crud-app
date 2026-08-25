import { useState, useRef, useEffect } from 'react'
import { toast } from 'react-toastify'
import { useTasks } from '../hooks/useTasks'
import { TITLE_MAX_LENGTH } from '../lib/constants'

const DATE_FORMAT_OPTIONS = Object.freeze({
  year: 'numeric',
  month: 'short',
  day: 'numeric',
})

/**
 * Validates a task title.
 * Returns an error message string if invalid, or null if valid.
 *
 * @param {string} title
 * @returns {string | null}
 */
function validateTitle(title) {
  const trimmed = title.trim()
  if (trimmed.length === 0) {
    return 'Title cannot be empty'
  }
  if (trimmed.length > TITLE_MAX_LENGTH) {
    return `Title cannot exceed ${TITLE_MAX_LENGTH} characters`
  }
  return null
}

/**
 * Renders a single task item with checkbox, inline editing, and delete.
 *
 * @param {{ task: { id: string, title: string, completed: boolean, createdAt: string } }} props
 */
export function TaskItem({ task }) {
  const { updateTask, deleteTask } = useTasks()
  const [isEditing, setIsEditing] = useState(false)
  const [editValue, setEditValue] = useState(task.title)
  const [fieldError, setFieldError] = useState(null)
  const inputRef = useRef(null)

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus()
    }
  }, [isEditing])

  const handleToggle = async () => {
    try {
      await updateTask(task.id, { completed: !task.completed })
      toast.success('Task updated')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update task')
    }
  }

  const handleEditStart = () => {
    setEditValue(task.title)
    setFieldError(null)
    setIsEditing(true)
  }

  const handleEditCancel = () => {
    setEditValue(task.title)
    setFieldError(null)
    setIsEditing(false)
  }

  const handleEditSave = async () => {
    const validationError = validateTitle(editValue)
    if (validationError) {
      setFieldError(validationError)
      return
    }

    setFieldError(null)
    try {
      await updateTask(task.id, { title: editValue.trim() })
      toast.success('Task updated')
      setIsEditing(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update task')
    }
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Enter') {
      handleEditSave()
    } else if (event.key === 'Escape') {
      handleEditCancel()
    }
  }

  const handleDelete = async () => {
    const confirmed = window.confirm(`Delete "${task.title}"?`)
    if (!confirmed) return

    try {
      await deleteTask(task.id)
      toast.success('Task deleted')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete task')
    }
  }

  const formattedDate = new Date(task.createdAt).toLocaleDateString(
    undefined,
    DATE_FORMAT_OPTIONS,
  )

  const itemClassName = task.completed
    ? 'task-item task-item--completed'
    : 'task-item'

  return (
    <li className={itemClassName}>
      <input
        type="checkbox"
        checked={task.completed}
        onChange={handleToggle}
        aria-label={`Mark "${task.title}" as ${task.completed ? 'incomplete' : 'complete'}`}
      />

      {isEditing ? (
        <div className="task-item__edit-row">
          <input
            ref={inputRef}
            className="task-item__edit-input input"
            type="text"
            value={editValue}
            onChange={(e) => {
              setEditValue(e.target.value)
              if (fieldError) setFieldError(null)
            }}
            onKeyDown={handleKeyDown}
            aria-label="Edit task title"
          />
          <button className="btn" type="button" onClick={handleEditSave}>
            Save
          </button>
          <button className="btn" type="button" onClick={handleEditCancel}>
            Cancel
          </button>
          {fieldError && (
            <span className="field-error" role="alert">
              {fieldError}
            </span>
          )}
        </div>
      ) : (
        <>
          <span className="task-item__title">{task.title}</span>
          <span className="task-item__date">{formattedDate}</span>
          <div className="task-item__actions">
            <button className="btn" type="button" onClick={handleEditStart}>
              Edit
            </button>
            <button className="btn" type="button" onClick={handleDelete}>
              Delete
            </button>
          </div>
        </>
      )}
    </li>
  )
}
