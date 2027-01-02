import type { FieldErrors, UseFormRegister } from 'react-hook-form'

import { FormField } from '@/components/shared/form-field'
import { Select } from '@/components/ui/select'

export type UsageSettingsValues = {
  usageMediaTypeId: string
  usageThreshold: number
}

type MediaTypeOption = { id: string; name: string }

export type UsageMediaType = MediaTypeOption & { isActive: boolean }

export function buildUsageMediaTypeOptions(
  types: UsageMediaType[],
  configuredId: string | null,
): MediaTypeOption[] {
  const active = types
    .filter((type) => type.isActive)
    .map((type) => ({ id: type.id, name: type.name }))
  if (!configuredId || active.some((option) => option.id === configuredId)) {
    return active
  }
  const configured = types.find((type) => type.id === configuredId)
  return [
    ...active,
    {
      id: configuredId,
      name: configured
        ? `${configured.name} (inactivo)`
        : 'Tipo configurado (no disponible)',
    },
  ]
}

export function UsageSettingsFields({
  register,
  errors,
  disabled,
  mediaTypes,
}: {
  register: UseFormRegister<UsageSettingsValues>
  errors: FieldErrors<UsageSettingsValues>
  disabled: boolean
  mediaTypes: MediaTypeOption[]
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-2">
        <label
          htmlFor="settings-usage-media-type"
          className="text-sm font-medium"
        >
          Tipo de medio para conteo
        </label>
        <Select
          id="settings-usage-media-type"
          disabled={disabled}
          aria-invalid={Boolean(errors.usageMediaTypeId)}
          {...register('usageMediaTypeId')}
        >
          <option value="">Sin configurar</option>
          {mediaTypes.map((type) => (
            <option key={type.id} value={type.id}>
              {type.name}
            </option>
          ))}
        </Select>
        {errors.usageMediaTypeId?.message ? (
          <p className="text-xs text-destructive">
            {errors.usageMediaTypeId.message}
          </p>
        ) : null}
      </div>
      <FormField
        id="settings-usage-threshold"
        label="Umbral de bajo uso"
        type="number"
        min={0}
        max={10000}
        error={errors.usageThreshold?.message}
        disabled={disabled}
        {...register('usageThreshold', { valueAsNumber: true })}
      />
    </div>
  )
}
