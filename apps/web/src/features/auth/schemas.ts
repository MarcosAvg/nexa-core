import { z } from 'zod'

const email = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Ingresa el correo')
  .max(254)
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Correo inválido')

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Ingresa la contraseña'),
})

export const setupSchema = z
  .object({
    email,
    fullName: z.string().trim().min(1, 'Ingresa el nombre').max(160),
    password: z.string().min(12, 'Usa al menos 12 caracteres').max(256),
    confirmPassword: z.string().min(1, 'Confirma la contraseña'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Las contraseñas no coinciden',
    path: ['confirmPassword'],
  })

export type LoginInput = z.infer<typeof loginSchema>
export type SetupFormInput = z.infer<typeof setupSchema>
export type SetupInput = Omit<SetupFormInput, 'confirmPassword'>
