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
import { fetchMediaTypes } from '@/features/media'
import { documentKeys, mediaKeys } from '@/lib/query-keys'
import {
  fetchInstanceSettings,
  updateInstanceSettings,
} from '../api/documents-api'
import type { InstanceSettings } from '../schemas'
import { EmailTemplatesFields } from './email-templates-fields'
import {
  buildUsageMediaTypeOptions,
  UsageSettingsFields,
} from './usage-settings-fields'

const settingsSchema = z.object({
  organizationName: z.string().trim().max(200),
  city: z.string().trim().max(200),
  replacementCost: z.string().trim().max(500),
  timezone: z.string().trim().min(1, 'Ingresa la zona horaria').max(80),
  qrEmailSubject: z.string().trim().min(1, 'Requerido').max(300),
  qrEmailBody: z.string().trim().min(1, 'Requerido').max(10_000),
  responsivaEmailSubject: z.string().trim().min(1, 'Requerido').max(300),
  responsivaEmailBody: z.string().trim().min(1, 'Requerido').max(10_000),
  usageMediaTypeId: z.string(),
  usageThreshold: z
    .number()
    .int('Usa un número entero')
    .min(0, 'Mínimo 0')
    .max(10000, 'Máximo 10000'),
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
      label: 'Zona horaria',
      placeholder: 'Ej. America/Monterrey',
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
        qrEmailSubject: values.qrEmailSubject.trim(),
        qrEmailBody: values.qrEmailBody.trim(),
        responsivaEmailSubject: values.responsivaEmailSubject.trim(),
        responsivaEmailBody: values.responsivaEmailBody.trim(),
        usageMediaTypeId: values.usageMediaTypeId || null,
        usageThreshold: values.usageThreshold,
      }),
    onSuccess: async (updated) => {
      queryClient.setQueryData(documentKeys.settings, updated)
      await queryClient.invalidateQueries({ queryKey: documentKeys.settings })
      toast.success('Ajustes de responsiva guardados')
    },
  })
}

type FormFieldsProps = {
  register: UseFormRegister<SettingsValues>
  errors: FieldErrors<SettingsValues>
  disabled: boolean
}

function UsageSettingsSection({
  register,
  errors,
  disabled,
  mediaTypes,
}: FormFieldsProps & { mediaTypes: Array<{ id: string; name: string }> }) {
  return (
    <FormSection
      title="Conteo de uso de medios"
      description="Tipo de medio y umbral para la plantilla y las vistas de conteo de uso."
    >
      <UsageSettingsFields
        register={register}
        errors={errors}
        disabled={disabled}
        mediaTypes={mediaTypes}
      />
    </FormSection>
  )
}

function SettingsActions({
  canManage,
  isPending,
}: {
  canManage: boolean
  isPending: boolean
}) {
  if (!canManage) return null
  return (
    <div className="flex justify-end">
      <Button type="submit" className="min-h-11" disabled={isPending}>
        {isPending ? 'Guardando…' : 'Guardar ajustes'}
      </Button>
    </div>
  )
}

function SettingsForm({
  settings,
  mediaTypes,
  canManage,
}: {
  settings: InstanceSettings
  mediaTypes: Array<{ id: string; name: string }>
  canManage: boolean
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SettingsValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      ...settings,
      usageMediaTypeId: settings.usageMediaTypeId ?? '',
    },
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
        description="Estos datos se llenan solos en las plantillas: {organizacion}, {ciudad}, {monto} y la fecha."
      >
        <SettingsFields
          register={register}
          errors={errors}
          disabled={!canManage}
        />
        {mutation.error ? <ErrorAlert error={mutation.error} /> : null}
      </FormSection>
      <UsageSettingsSection
        register={register}
        errors={errors}
        disabled={!canManage}
        mediaTypes={mediaTypes}
      />
      <FormSection
        title="Plantillas de correo"
        description="Se usan para preparar el mensaje con mailto: al enviar responsivas y pases temporales; puedes ajustar asunto y cuerpo con marcadores."
      >
        <EmailTemplatesFields
          register={register}
          errors={errors}
          disabled={!canManage}
        />
      </FormSection>
      <SettingsActions canManage={canManage} isPending={mutation.isPending} />
    </form>
  )
}

export function SettingsPanel() {
  const canManage = useAuth().can('catalogs.manage')
  const query = useQuery({
    queryKey: documentKeys.settings,
    queryFn: fetchInstanceSettings,
  })
  const typesQuery = useQuery({
    queryKey: mediaKeys.types,
    queryFn: fetchMediaTypes,
  })
  const mediaTypes = buildUsageMediaTypeOptions(
    typesQuery.data ?? [],
    query.data?.usageMediaTypeId ?? null,
  )
  return (
    <section className="flex flex-col gap-4">
      <SectionHeader
        title="Ajustes de la instancia"
        description="Datos generales para autollenar responsivas."
      />
      {query.error ? <ErrorAlert error={query.error} /> : null}
      {typesQuery.error ? <ErrorAlert error={typesQuery.error} /> : null}
      {query.isLoading ? <LoadingList /> : null}
      {query.data ? (
        <SettingsForm
          settings={query.data}
          mediaTypes={mediaTypes}
          canManage={canManage}
        />
      ) : null}
    </section>
  )
}
