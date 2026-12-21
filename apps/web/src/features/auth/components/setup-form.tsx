import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'

import { FormField } from '@/components/shared/form-field'
import { Alert, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/lib/api-client'
import { useAuth } from '../hooks/auth-context'
import { setupSchema, type SetupFormInput } from '../schemas'

const fields = [
  {
    name: 'fullName',
    label: 'Nombre completo',
    type: 'text',
    autoComplete: 'name',
  },
  { name: 'email', label: 'Correo', type: 'email', autoComplete: 'email' },
  {
    name: 'password',
    label: 'Contraseña',
    type: 'password',
    autoComplete: 'new-password',
  },
  {
    name: 'confirmPassword',
    label: 'Confirmar contraseña',
    type: 'password',
    autoComplete: 'new-password',
  },
] as const

export function SetupForm() {
  const { completeSetup } = useAuth()
  const [submitError, setSubmitError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SetupFormInput>({
    resolver: zodResolver(setupSchema),
    defaultValues: {
      email: '',
      fullName: '',
      password: '',
      confirmPassword: '',
    },
  })

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null)
    try {
      const { email, fullName, password } = values
      await completeSetup({ email, fullName, password })
    } catch (error) {
      setSubmitError(
        error instanceof ApiError
          ? error.message
          : 'No se pudo crear el administrador. Intenta de nuevo.',
      )
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {fields.map((field) => (
        <FormField
          key={field.name}
          id={field.name}
          label={field.label}
          type={field.type}
          autoComplete={field.autoComplete}
          error={errors[field.name]?.message}
          {...register(field.name)}
        />
      ))}
      {submitError ? (
        <Alert variant="destructive">
          <AlertTitle>{submitError}</AlertTitle>
        </Alert>
      ) : null}
      <Button
        type="submit"
        size="lg"
        disabled={isSubmitting}
        className="w-full"
      >
        {isSubmitting ? 'Creando…' : 'Crear administrador'}
      </Button>
    </form>
  )
}
