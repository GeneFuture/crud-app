import { z } from 'zod'
import {
  DEFAULT_PRIORITY,
  DESCRIPTION_MAX_LENGTH,
  PRIORITIES,
  TITLE_MAX_LENGTH,
} from '../lib/constants.js'

const prioritySchema = z.enum(PRIORITIES)

const titleSchema = z
  .string({ required_error: 'Title is required' })
  .trim()
  .min(1, 'Title is required')
  .max(TITLE_MAX_LENGTH, `Title must be at most ${TITLE_MAX_LENGTH} characters`)

const descriptionSchema = z
  .string()
  .max(
    DESCRIPTION_MAX_LENGTH,
    `Description must be at most ${DESCRIPTION_MAX_LENGTH} characters`,
  )

/** Payload accepted when creating a todo. */
export const createTodoSchema = z.object({
  title: titleSchema,
  description: descriptionSchema.optional().default(''),
  priority: prioritySchema.default(DEFAULT_PRIORITY),
})

/** Payload accepted when replacing a todo (PUT): completed is mandatory. */
export const replaceTodoSchema = createTodoSchema.extend({
  completed: z.boolean({
    required_error: 'Completed flag is required for a full replacement',
  }),
})

/** Payload accepted when partially updating a todo (PATCH). */
export const updateTodoSchema = z
  .object({
    title: titleSchema,
    description: descriptionSchema,
    priority: prioritySchema,
    completed: z.boolean(),
  })
  .partial()

/** Full todo entity as returned by the API. */
export const todoSchema = z.object({
  id: z.string().uuid(),
  title: titleSchema,
  description: descriptionSchema,
  completed: z.boolean(),
  priority: prioritySchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})

/**
 * Converts Zod issues into a flat, UI-friendly list.
 *
 * @param {import('zod').ZodIssue[]} issues
 * @returns {{ path: string, message: string }[]}
 */
export function formatZodIssues(issues) {
  return issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }))
}
