import { describe, expect, it } from 'vitest'
import {
  createTodoSchema,
  replaceTodoSchema,
  todoSchema,
  updateTodoSchema,
} from '../../../src/schemas/todoSchema.js'
import {
  DESCRIPTION_MAX_LENGTH,
  TITLE_MAX_LENGTH,
} from '../../../src/lib/constants.js'

const firstIssue = (result) => result.error.issues[0]

describe('createTodoSchema', () => {
  it('parses a minimal payload and applies defaults', () => {
    const result = createTodoSchema.safeParse({ title: 'Buy milk' })

    expect(result.success).toBe(true)
    expect(result.data).toEqual({
      title: 'Buy milk',
      description: '',
      priority: 'medium',
    })
  })

  it.each(['low', 'medium', 'high'])('accepts priority "%s"', (priority) => {
    const result = createTodoSchema.safeParse({ title: 'Task', priority })
    expect(result.success).toBe(true)
    expect(result.data.priority).toBe(priority)
  })

  it('trims surrounding whitespace from the title', () => {
    const result = createTodoSchema.safeParse({ title: '  Buy milk  ' })
    expect(result.success).toBe(true)
    expect(result.data.title).toBe('Buy milk')
  })

  it('rejects an empty title with a friendly message', () => {
    const result = createTodoSchema.safeParse({ title: '' })
    expect(result.success).toBe(false)
    expect(firstIssue(result).message).toBe('Title is required')
  })

  it('rejects a whitespace-only title', () => {
    const result = createTodoSchema.safeParse({ title: '   ' })
    expect(result.success).toBe(false)
  })

  it('rejects a missing title', () => {
    const result = createTodoSchema.safeParse({})
    expect(result.success).toBe(false)
  })

  it('rejects a title above the maximum length', () => {
    const result = createTodoSchema.safeParse({
      title: 'x'.repeat(TITLE_MAX_LENGTH + 1),
    })
    expect(result.success).toBe(false)
  })

  it('accepts a title at exactly the maximum length', () => {
    const result = createTodoSchema.safeParse({
      title: 'x'.repeat(TITLE_MAX_LENGTH),
    })
    expect(result.success).toBe(true)
  })

  it('rejects a description above the maximum length', () => {
    const result = createTodoSchema.safeParse({
      title: 'Task',
      description: 'x'.repeat(DESCRIPTION_MAX_LENGTH + 1),
    })
    expect(result.success).toBe(false)
  })

  it('rejects an unknown priority', () => {
    const result = createTodoSchema.safeParse({
      title: 'Task',
      priority: 'urgent',
    })
    expect(result.success).toBe(false)
  })

  it('rejects a non-string title', () => {
    const result = createTodoSchema.safeParse({ title: 42 })
    expect(result.success).toBe(false)
  })
})

describe('replaceTodoSchema', () => {
  const fullInput = {
    title: 'Ship release',
    description: 'Tag and publish',
    priority: 'high',
    completed: true,
  }

  it('accepts a complete replacement payload', () => {
    const result = replaceTodoSchema.safeParse(fullInput)
    expect(result.success).toBe(true)
    expect(result.data).toEqual(fullInput)
  })

  it('rejects a payload without the completed flag', () => {
    const { completed: _completed, ...withoutCompleted } = fullInput
    const result = replaceTodoSchema.safeParse(withoutCompleted)
    expect(result.success).toBe(false)
  })

  it('rejects a payload without a title', () => {
    const { title: _title, ...withoutTitle } = fullInput
    const result = replaceTodoSchema.safeParse(withoutTitle)
    expect(result.success).toBe(false)
  })
})

describe('updateTodoSchema', () => {
  it('accepts a single-field patch', () => {
    const result = updateTodoSchema.safeParse({ completed: true })
    expect(result.success).toBe(true)
    expect(result.data).toEqual({ completed: true })
  })

  it('accepts a title-only patch', () => {
    const result = updateTodoSchema.safeParse({ title: 'Renamed' })
    expect(result.success).toBe(true)
  })

  it('accepts an empty patch', () => {
    const result = updateTodoSchema.safeParse({})
    expect(result.success).toBe(true)
  })

  it('rejects an invalid patched field', () => {
    const result = updateTodoSchema.safeParse({ title: '' })
    expect(result.success).toBe(false)
  })
})

describe('todoSchema', () => {
  const validEntity = {
    id: '3f2b8c1a-9d4e-4a7b-8c1d-2e5f6a7b8c9d',
    title: 'Write tests',
    description: '',
    completed: false,
    priority: 'medium',
    createdAt: '2026-08-25T08:00:00.000Z',
    updatedAt: '2026-08-25T08:00:00.000Z',
  }

  it('accepts a complete todo entity', () => {
    expect(todoSchema.safeParse(validEntity).success).toBe(true)
  })

  it('rejects an entity with an invalid id', () => {
    const result = todoSchema.safeParse({ ...validEntity, id: 'not-a-uuid' })
    expect(result.success).toBe(false)
  })

  it('rejects an entity with a non-datetime timestamp', () => {
    const result = todoSchema.safeParse({
      ...validEntity,
      createdAt: 'yesterday',
    })
    expect(result.success).toBe(false)
  })

  it('rejects an entity missing required fields', () => {
    const result = todoSchema.safeParse({ title: 'Incomplete' })
    expect(result.success).toBe(false)
  })
})
