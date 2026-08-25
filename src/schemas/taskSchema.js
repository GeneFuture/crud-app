import { z } from 'zod'
import {
  TITLE_MAX_LENGTH,
  TITLE_MIN_LENGTH,
} from '../lib/constants.js'

/**
 * Full Task entity schema — used to validate persisted records.
 */
export const taskSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(TITLE_MIN_LENGTH).max(TITLE_MAX_LENGTH),
  completed: z.boolean(),
  createdAt: z.string().datetime(),
})

/**
 * Schema for creating a new task — only the title is required.
 * Trims whitespace before length validation.
 */
export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(TITLE_MIN_LENGTH, 'Title is required')
    .max(TITLE_MAX_LENGTH, 'Title must be at most 100 characters'),
})

/**
 * Schema for partially updating an existing task — all fields are optional.
 */
export const updateTaskSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(TITLE_MIN_LENGTH, 'Title is required')
      .max(TITLE_MAX_LENGTH, 'Title must be at most 100 characters'),
    completed: z.boolean(),
  })
  .partial()

/**
 * Formats Zod validation issues into a plain array of { path, message } objects.
 *
 * @param {z.ZodIssue[]} issues
 * @returns {{ path: string, message: string }[]}
 */
export function formatZodIssues(issues) {
  return issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }))
}
