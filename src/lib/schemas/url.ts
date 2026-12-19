import { z } from 'zod'

/**
 * Validates that a URL is either:
 * - A well-formed https:// or http:// URL, OR
 * - A safe same-origin static/GridFS asset path (e.g. /api/files/... or /images/...)
 * Strictly blocks javascript:, data:, vbscript:, file:, protocol-relative //, and HTML markup.
 */
export const safeHttpUrlSchema = z
  .string()
  .trim()
  .min(1, 'Valid URL is required')
  .refine(
    (value) => !/[<>]/.test(value),
    'URL contains disallowed HTML characters',
  )
  .refine((value) => {
    if (value.startsWith('/') && !value.startsWith('//')) {
      return /^\/(api\/files|images|icons)\/[a-zA-Z0-9/_\-.%]+$/.test(value)
    }
    try {
      const parsed = new URL(value)
      return parsed.protocol === 'https:' || parsed.protocol === 'http:'
    } catch {
      return false
    }
  }, 'URL must use https://, http://, or a safe /api/files/ path')

export const uuidSchema = z.string().uuid('Invalid UUID identifier')
