import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FormSection } from '@/components/shared/form-section'
import { fetchMediaTypes } from '@/features/media'
import { mediaKeys } from '@/lib/query-keys'
import { useSaveSettings } from '../hooks/use-save-settings'
import type { InstanceSettings } from '../schemas'
import { SettingsFormActions } from './settings-form-actions'
import {
  buildUsageMediaTypeOptions,
  UsageSettingsFields,
  type UsageSettingsValues,
} from './usage-settings-fields'

const usageSchema = z.object({
  usageMediaTypeId: z.string(),
  usageThreshold: z
    .number()
    .int('Usa un número entero')
    .min(0, 'Mínimo 0')
    .max(10000, 'Máximo 10000'),
})

export function UsageSettingsForm({
  settings,
  canManage,
}: {
  settings: InstanceSettings
  canManage: boolean
}) {
  const typesQuery = useQuery({
    queryKey: mediaKeys.types,
    queryFn: fetchMediaTypes,
  })
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<UsageSettingsValues>({
    resolver: zodResolver(usageSchema),
    defaultValues: {
      usageMediaTypeId: settings.usageMediaTypeId ?? '',
      usageThreshold: settings.usageThreshold,
    },
  })
  const mutation = useSaveSettings('Ajustes de conteo de uso guardados')
  const mediaTypes = buildUsageMediaTypeOptions(
    typesQuery.data ?? [],
    settings.usageMediaTypeId,
  )
  return (
    <FormSection
      title="Conteo de uso de medios"
      description="Tipo de medio y umbral para la plantilla y las vistas de conteo de uso."
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={handleSubmit((values) =>
          mutation.mutate({
            usageMediaTypeId: values.usageMediaTypeId || null,
            usageThreshold: values.usageThreshold,
          }),
        )}
      >
        {typesQuery.error ? <ErrorAlert error={typesQuery.error} /> : null}
        <UsageSettingsFields
          register={register}
          errors={errors}
          disabled={!canManage || typesQuery.isLoading}
          mediaTypes={mediaTypes}
        />
        {mutation.error ? <ErrorAlert error={mutation.error} /> : null}
        <SettingsFormActions
          canManage={canManage}
          isPending={mutation.isPending}
        />
      </form>
    </FormSection>
  )
}
