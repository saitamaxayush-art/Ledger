import type { ErrorCode } from './types'

/** Codes from the backend, plus two for when no proper reply arrives. */
export type ClientErrorCode = ErrorCode | 'NETWORK' | 'SERVER'

export class ApiError extends Error {
  code: ClientErrorCode
  field?: string
  constructor(code: ClientErrorCode, message: string, field?: string) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.field = field
  }
}

export const HTTP_STATUS: Record<ErrorCode, number> = {
  VALIDATION: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  SLOT_CLASH: 409,
  ITEM_UNAVAILABLE: 409,
  INVALID_STATE: 409,
}

export const ERROR_CODES = Object.keys(HTTP_STATUS) as ErrorCode[]

export const isApiError = (e: unknown, code?: ClientErrorCode): e is ApiError =>
  e instanceof ApiError && (code === undefined || e.code === code)

/** A message that is safe to show for any thrown value. */
export function errorMessage(e: unknown) {
  if (e instanceof ApiError) return e.message
  return 'Something went wrong in the page. Reload and try again.'
}
