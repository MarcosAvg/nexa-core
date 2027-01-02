import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FormField } from '@/components/shared/form-field'
import { FormSection } from '@/components/shared/form-section'
import type { InstanceSettings } from '../schemas'
import { useSaveSettings } from '../hooks/use-save-settings'
import { SettingsFormActions } from './settings-form-actions'

const instanceSchema = z.object({
  organizationName: z.string().trim().max(200),
  city: z.string().trim().max(200),
  replacementCost: z.string().trim().max(500),
  timezone: z.string().trim().min(1, 'Ingresa la zona horaria').max(80),
})

type InstanceValues = z.infer<typeof instanceSchema>

const FIELDS: Array<{
  id: string
  name: keyof InstanceValues
  label: string
  placeholder?: string
}> = [
  {
    id: 'settings-organization',
    name: 'organizationName',
    label: 'Organización',
  },
  { id: 'settings-city', name: 'city', label: 'Ciudad o lugar' },
  {
    id: 'settings-cost',
    name: 'replacementCost',
    label: 'Monto de reposición',
  },
  {
    id: 'settings-timezone',
    name: 'timezone',
    label: 'Zona horaria',
    placeholder: 'Ej. America/Monterrey',
  },
]

export function InstanceSettingsForm({
  settings,
  canManage,
}: {
  settings: InstanceSettings
  canManage: boolean
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<InstanceValues>({
    resolver: zodResolver(instanceSchema),
    defaultValues: {
      organizationName: settings.organizationName,
      city: settings.city,
      replacementCost: settings.replacementCost,
      timezone: settings.timezone,
    },
  })
  const mutation = useSaveSettings('Ajustes de la instancia guardados')
  return (
    <FormSection
      title="Datos de la instancia"
      description="Datos generales para autollenar responsivas y fechas."
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={handleSubmit((values) =>
          mutation.mutate({
            organizationName: values.organizationName.trim(),
            city: values.city.trim(),
            replacementCost: values.replacementCost.trim(),
            timezone: values.timezone.trim(),
          }),
        )}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {FIELDS.map((field) => (
            <FormField
              key={field.id}
              id={field.id}
              label={field.label}
              placeholder={field.placeholder}
              error={errors[field.name]?.message}
              disabled={!canManage}
              {...register(field.name)}
            />
          ))}
        </div>
        {mutation.error ? <ErrorAlert error={mutation.error} /> : null}
        <SettingsFormActions
          canManage={canManage}
          isPending={mutation.isPending}
        />
      </form>
    </FormSection>
  )
}
