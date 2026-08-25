import { TaskItem } from './TaskItem'

/**
 * Renders a list of tasks as an unordered list.
 *
 * @param {{ tasks: Array<{ id: string, title: string, completed: boolean, createdAt: string }> }} props
 */
export function TaskList({ tasks }) {
  return (
    <ul className="task-list">
      {tasks.map((task) => (
        <TaskItem key={task.id} task={task} />
      ))}
    </ul>
  )
}
