import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  useForm,
  type FieldErrors,
  type UseFormRegister,
} from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FormField } from '@/components/shared/form-field'
import { FormSection } from '@/components/shared/form-section'
import { LoadingList } from '@/components/shared/loading-list'
import { SectionHeader } from '@/components/shared/section-header'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'
import { documentKeys } from '@/lib/query-keys'
import {
  fetchInstanceSettings,
  updateInstanceSettings,
} from '../api/documents-api'
import type { InstanceSettings } from '../schemas'

const settingsSchema = z.object({
  organizationName: z.string().trim().max(200),
  city: z.string().trim().max(200),
  replacementCost: z.string().trim().max(500),
  timezone: z.string().trim().min(1, 'Ingresa la zona horaria').max(80),
})

type SettingsValues = z.infer<typeof settingsSchema>

function SettingsFields({
  register,
  errors,
  disabled,
}: {
  register: UseFormRegister<SettingsValues>
  errors: FieldErrors<SettingsValues>
  disabled: boolean
}) {
  const fields: Array<{
    id: string
    name: keyof SettingsValues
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
      label: 'Zona horaria (IANA)',
      placeholder: 'America/Monterrey',
    },
  ]
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((field) => (
        <FormField
          key={field.id}
          id={field.id}
          label={field.label}
          placeholder={field.placeholder}
          error={errors[field.name]?.message}
          disabled={disabled}
          {...register(field.name)}
        />
      ))}
    </div>
  )
}

function useUpdateSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: SettingsValues) =>
      updateInstanceSettings({
        organizationName: values.organizationName.trim(),
        city: values.city.trim(),
        replacementCost: values.replacementCost.trim(),
        timezone: values.timezone.trim(),
      }),
    onSuccess: async (updated) => {
      queryClient.setQueryData(documentKeys.settings, updated)
      await queryClient.invalidateQueries({ queryKey: documentKeys.settings })
      toast.success('Ajustes de responsiva guardados')
    },
  })
}

function SettingsForm({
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
  } = useForm<SettingsValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: settings,
  })
  const mutation = useUpdateSettings()
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={handleSubmit((values) => mutation.mutate(values))}
    >
      <FormSection
        title="Ajustes de responsiva"
        description="Datos de la instancia que se autollenan en las plantillas: {organizacion}, {ciudad}, {monto} y la fecha."
      >
        <SettingsFields
          register={register}
          errors={errors}
          disabled={!canManage}
        />
        {mutation.error ? <ErrorAlert error={mutation.error} /> : null}
        {canManage ? (
          <div className="flex justify-end">
            <Button
              type="submit"
              className="min-h-11"
              disabled={mutation.isPending}
            >
              {mutation.isPending ? 'Guardando…' : 'Guardar ajustes'}
            </Button>
          </div>
        ) : null}
      </FormSection>
    </form>
  )
}

export function SettingsPanel() {
  const canManage = useAuth().can('catalogs.manage')
  const query = useQuery({
    queryKey: documentKeys.settings,
    queryFn: fetchInstanceSettings,
  })
  return (
    <section className="flex flex-col gap-4">
      <SectionHeader
        title="Ajustes de la instancia"
        description="Datos generales para autollenar responsivas."
      />
      {query.error ? <ErrorAlert error={query.error} /> : null}
      {query.isLoading ? <LoadingList /> : null}
      {query.data ? (
        <SettingsForm settings={query.data} canManage={canManage} />
      ) : null}
    </section>
  )
}
