export const HTTP_STATUS = Object.freeze({
  OK: 200,
  CREATED: 201,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  NOT_FOUND: 404,
  INTERNAL_SERVER_ERROR: 500,
})

export const NETWORK_ERROR_STATUS = 0

export class ApiError extends Error {
  /**
   * @param {number} status - HTTP status (0 for network-level failures).
   * @param {string} message - User-friendly message.
   * @param {{ path: string, message: string }[]} [details]
   */
  constructor(status, message, details = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

/**
 * Normalizes any thrown value (axios error, ApiError, unknown) into an
 * ApiError with a user-friendly message.
 *
 * @param {unknown} error
 * @returns {ApiError}
 */
export function toApiError(error) {
  if (error instanceof ApiError) {
    return error
  }

  const response = /** @type {{ response?: { status: number, data?: { error?: { message?: string, details?: unknown[] } } } }} */ (
    error
  )?.response

  if (response) {
    const payload = response.data?.error ?? {}
    return new ApiError(
      response.status,
      payload.message ?? `Request failed with status ${response.status}`,
      payload.details ?? [],
    )
  }

  const code = /** @type {{ code?: string, message?: string }} */ (error)?.code
  if (code === 'ERR_NETWORK' || code === 'ECONNABORTED') {
    return new ApiError(NETWORK_ERROR_STATUS, 'Network error — please try again')
  }

  return new ApiError(NETWORK_ERROR_STATUS, 'Unexpected error — please try again')
}
