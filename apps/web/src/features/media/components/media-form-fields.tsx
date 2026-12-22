import type { FieldErrors, UseFormRegister } from 'react-hook-form'

import { FormField } from '@/components/shared/form-field'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import type { MediaType } from '../schemas'

export type MediaFormValues = {
  mediaTypeId: string
  identifier: string
  notes: string
  permissionNodeIds: string[]
}

export function MediaBasicFields({
  register,
  errors,
  types,
}: {
  register: UseFormRegister<MediaFormValues>
  errors: FieldErrors<MediaFormValues>
  types: MediaType[]
}) {
  return (
    <>
      <div className="flex flex-col gap-2">
        <label htmlFor="media-type" className="text-sm font-medium">
          Tipo de medio
        </label>
        <Select id="media-type" {...register('mediaTypeId')}>
          <option value="">Selecciona un tipo</option>
          {types
            .filter((type) => type.isActive)
            .map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
        </Select>
        {errors.mediaTypeId ? (
          <p className="text-xs text-destructive">
            {errors.mediaTypeId.message}
          </p>
        ) : null}
      </div>
      <FormField
        id="media-identifier"
        label="Folio o identificador (opcional)"
        error={errors.identifier?.message}
        {...register('identifier')}
      />
      <div className="flex flex-col gap-2">
        <label htmlFor="media-notes" className="text-sm font-medium">
          Notas
        </label>
        <Textarea id="media-notes" {...register('notes')} />
      </div>
    </>
  )
}
