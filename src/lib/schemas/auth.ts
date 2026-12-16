import { z } from 'zod'

export const adminSignInSchema = z.object({
  email: z.string().trim().email('Valid email address is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})

export type AdminSignInInput = z.infer<typeof adminSignInSchema>
