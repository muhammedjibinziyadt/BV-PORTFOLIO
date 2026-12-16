export type ServiceErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'DATABASE_ERROR'
  | 'STORAGE_ERROR'
  | 'CONFIGURATION_ERROR'

export class ServiceError extends Error {
  readonly code: ServiceErrorCode
  readonly statusCode: number
  readonly details?: unknown

  constructor(
    code: ServiceErrorCode,
    message: string,
    details?: unknown,
  ) {
    super(message)
    this.name = 'ServiceError'
    this.code = code
    this.details = details
    this.statusCode = mapCodeToHttpStatus(code)
  }
}

function mapCodeToHttpStatus(code: ServiceErrorCode): number {
  switch (code) {
    case 'VALIDATION_ERROR':
      return 400
    case 'UNAUTHORIZED':
      return 401
    case 'FORBIDDEN':
      return 403
    case 'NOT_FOUND':
      return 404
    case 'CONFLICT':
      return 409
    case 'CONFIGURATION_ERROR':
      return 503
    case 'STORAGE_ERROR':
    case 'DATABASE_ERROR':
    default:
      return 500
  }
}

export function mapSupabaseError(
  error: { code?: string; message: string; details?: string | null },
  fallbackMessage = 'Database operation failed',
): ServiceError {
  if (error.code === '23505') {
    return new ServiceError(
      'CONFLICT',
      'A record with this unique value already exists.',
      error,
    )
  }
  if (error.code === '23503') {
    return new ServiceError(
      'VALIDATION_ERROR',
      'Referenced record does not exist.',
      error,
    )
  }
  if (error.code === 'PGRST116') {
    return new ServiceError('NOT_FOUND', 'Requested record was not found.', error)
  }
  if (error.code === '42501') {
    return new ServiceError(
      'FORBIDDEN',
      'You do not have permission to perform this action.',
      error,
    )
  }

  return new ServiceError(
    'DATABASE_ERROR',
    error.message || fallbackMessage,
    error,
  )
}
