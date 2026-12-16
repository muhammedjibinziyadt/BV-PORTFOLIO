import { z } from 'zod'

/**
 * Validates that a URL is well-formed and strictly uses http:// or https://,
 * blocking javascript:, data:, vbscript:, file:, and embedded HTML markup.
 */
export const safeHttpUrlSchema = z
  .string()
  .trim()
  .url('Valid URL is required')
  .refine(
    (value) => !/[<>]/.test(value),
    'URL contains disallowed HTML characters',
  )
  .refine((value) => {
    try {
      const parsed = new URL(value)
      return parsed.protocol === 'https:' || parsed.protocol === 'http:'
    } catch {
      return false
    }
  }, 'URL must use https:// or http:// protocol')

export const uuidSchema = z.string().uuid('Invalid UUID identifier')
