import { describe, expect, it } from 'vitest'
import { ApiError, HTTP_STATUS, toApiError } from '../../../src/api/errors.js'

describe('ApiError', () => {
  it('exposes status, message, and details', () => {
    const error = new ApiError(HTTP_STATUS.NOT_FOUND, 'Todo not found', [
      { path: 'title', message: 'required' },
    ])

    expect(error).toBeInstanceOf(Error)
    expect(error.name).toBe('ApiError')
    expect(error.status).toBe(HTTP_STATUS.NOT_FOUND)
    expect(error.message).toBe('Todo not found')
    expect(error.details).toHaveLength(1)
  })

  it('defaults details to an empty list', () => {
    const error = new ApiError(HTTP_STATUS.BAD_REQUEST, 'Validation failed')
    expect(error.details).toEqual([])
  })
})

describe('toApiError', () => {
  it('passes ApiError instances through unchanged', () => {
    const error = new ApiError(HTTP_STATUS.NOT_FOUND, 'Todo not found')
    expect(toApiError(error)).toBe(error)
  })

  it('normalizes an axios error with a response payload', () => {
    const axiosError = {
      response: {
        status: HTTP_STATUS.NOT_FOUND,
        data: {
          error: {
            status: HTTP_STATUS.NOT_FOUND,
            message: 'Todo not found',
            details: [{ path: 'id', message: 'unknown id' }],
          },
        },
      },
    }

    const error = toApiError(axiosError)
    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(HTTP_STATUS.NOT_FOUND)
    expect(error.message).toBe('Todo not found')
    expect(error.details).toHaveLength(1)
  })

  it('falls back to a generic message when the payload has none', () => {
    const error = toApiError({
      response: { status: HTTP_STATUS.INTERNAL_SERVER_ERROR, data: {} },
    })
    expect(error.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR)
    expect(error.message).toMatch(/500/)
  })

  it('maps network failures to status 0', () => {
    const error = toApiError({ code: 'ERR_NETWORK', message: 'Network Error' })
    expect(error.status).toBe(0)
    expect(error.message).toMatch(/network/i)
  })

  it('maps unknown failures to a friendly message', () => {
    const error = toApiError(undefined)
    expect(error.status).toBe(0)
    expect(error.message).toMatch(/unexpected/i)
  })
})
