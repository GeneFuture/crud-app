import { describe, expect, it } from 'vitest'
import {
  createTaskSchema,
  formatZodIssues,
  taskSchema,
  updateTaskSchema,
} from '../../../src/schemas/taskSchema.js'

const VALID_UUID = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d'
const VALID_ISO = '2026-01-15T09:00:00.000Z'

describe('createTaskSchema', () => {
  it('accepts a title of exactly 1 character', () => {
    const result = createTaskSchema.safeParse({ title: 'A' })
    expect(result.success).toBe(true)
    expect(result.data.title).toBe('A')
  })

  it('accepts a title of exactly 100 characters', () => {
    const title = 'x'.repeat(100)
    const result = createTaskSchema.safeParse({ title })
    expect(result.success).toBe(true)
    expect(result.data.title).toBe(title)
  })

  it('trims whitespace from the title', () => {
    const result = createTaskSchema.safeParse({ title: '  Hello  ' })
    expect(result.success).toBe(true)
    expect(result.data.title).toBe('Hello')
  })

  it('rejects an empty string with "Title is required"', () => {
    const result = createTaskSchema.safeParse({ title: '' })
    expect(result.success).toBe(false)
    const titleIssue = result.error.issues.find((i) => i.path.includes('title'))
    expect(titleIssue.message).toBe('Title is required')
  })

  it('rejects a whitespace-only string with "Title is required"', () => {
    const result = createTaskSchema.safeParse({ title: '   ' })
    expect(result.success).toBe(false)
    const titleIssue = result.error.issues.find((i) => i.path.includes('title'))
    expect(titleIssue.message).toBe('Title is required')
  })

  it('rejects a title of 101 characters with "Title must be at most 100 characters"', () => {
    const title = 'x'.repeat(101)
    const result = createTaskSchema.safeParse({ title })
    expect(result.success).toBe(false)
    const titleIssue = result.error.issues.find((i) => i.path.includes('title'))
    expect(titleIssue.message).toBe('Title must be at most 100 characters')
  })

  it('rejects when title is missing', () => {
    const result = createTaskSchema.safeParse({})
    expect(result.success).toBe(false)
  })
})

describe('updateTaskSchema', () => {
  it('accepts an empty object (partial update)', () => {
    const result = updateTaskSchema.safeParse({})
    expect(result.success).toBe(true)
  })

  it('accepts only title', () => {
    const result = updateTaskSchema.safeParse({ title: 'Updated' })
    expect(result.success).toBe(true)
    expect(result.data.title).toBe('Updated')
  })

  it('accepts only completed', () => {
    const result = updateTaskSchema.safeParse({ completed: true })
    expect(result.success).toBe(true)
    expect(result.data.completed).toBe(true)
  })

  it('accepts both title and completed', () => {
    const result = updateTaskSchema.safeParse({ title: 'Done', completed: true })
    expect(result.success).toBe(true)
  })

  it('rejects an invalid completed type', () => {
    const result = updateTaskSchema.safeParse({ completed: 'yes' })
    expect(result.success).toBe(false)
  })

  it('rejects an empty title in partial update', () => {
    const result = updateTaskSchema.safeParse({ title: '' })
    expect(result.success).toBe(false)
  })
})

describe('taskSchema (full entity)', () => {
  it('accepts a valid task entity', () => {
    const result = taskSchema.safeParse({
      id: VALID_UUID,
      title: 'Valid task',
      completed: false,
      createdAt: VALID_ISO,
    })
    expect(result.success).toBe(true)
  })

  it('rejects a non-uuid id', () => {
    const result = taskSchema.safeParse({
      id: 'not-a-uuid',
      title: 'Task',
      completed: false,
      createdAt: VALID_ISO,
    })
    expect(result.success).toBe(false)
  })

  it('rejects a non-ISO createdAt', () => {
    const result = taskSchema.safeParse({
      id: VALID_UUID,
      title: 'Task',
      completed: false,
      createdAt: 'not-a-date',
    })
    expect(result.success).toBe(false)
  })

  it('rejects when completed is missing', () => {
    const result = taskSchema.safeParse({
      id: VALID_UUID,
      title: 'Task',
      createdAt: VALID_ISO,
    })
    expect(result.success).toBe(false)
  })
})

describe('formatZodIssues', () => {
  it('returns an array of { path, message } from Zod issues', () => {
    const result = createTaskSchema.safeParse({ title: '' })
    expect(result.success).toBe(false)
    const formatted = formatZodIssues(result.error.issues)
    expect(formatted).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'title', message: 'Title is required' }),
      ]),
    )
  })

  it('returns an empty array when there are no issues', () => {
    expect(formatZodIssues([])).toEqual([])
  })
})
