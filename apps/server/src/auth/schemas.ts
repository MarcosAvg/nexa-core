import { z } from 'zod'

const email = z.string().trim().toLowerCase().email().max(254)
const fullName = z.string().trim().min(1).max(160)

export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(256),
})

export function setupSchema(passwordMinLength: number) {
  return z.object({
    email,
    fullName,
    password: z.string().min(passwordMinLength).max(256),
  })
}

export type LoginInput = z.infer<typeof loginSchema>
export type SetupInput = z.infer<ReturnType<typeof setupSchema>>
