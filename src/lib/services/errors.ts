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

export function mapMongoError(
  error: unknown,
  fallbackMessage = 'Database operation failed',
): ServiceError {
  if (error instanceof ServiceError) return error
  if (error && typeof error === 'object') {
    const err = error as { code?: unknown; message?: unknown }
    if (err.code === 11000) {
      return new ServiceError(
        'CONFLICT',
        'A record with this unique value already exists.',
        error,
      )
    }
    if (typeof err.message === 'string' && err.message.trim().length > 0) {
      return new ServiceError('DATABASE_ERROR', err.message, error)
    }
  }
  return new ServiceError('DATABASE_ERROR', fallbackMessage, error)
}
