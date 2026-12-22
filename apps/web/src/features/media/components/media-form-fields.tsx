import { Check } from 'lucide-react'
import {
  Controller,
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from 'react-hook-form'

import { FormField } from '@/components/shared/form-field'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { getMediaColor } from '@/lib/media-colors'
import { cn } from '@/lib/utils'
import type { MediaType } from '../schemas'

export type MediaFormValues = {
  mediaTypeId: string
  identifier: string
  notes: string
}

export function requirementsLabel(type: MediaType) {
  const flags = [
    type.requiresIdentifier ? 'Folio' : null,
    type.requiresProgramming ? 'Programación' : null,
    type.requiresResponsiva ? 'Responsiva' : null,
  ].filter(Boolean)
  return flags.length > 0 ? flags.join(' · ') : 'Sin requisitos adicionales'
}

function MediaTypePicker({
  control,
  types,
}: {
  control: Control<MediaFormValues>
  types: MediaType[]
}) {
  return (
    <Controller
      control={control}
      name="mediaTypeId"
      render={({ field, fieldState }) => (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">Tipo de medio</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {types
              .filter((type) => type.isActive || type.id === field.value)
              .map((type) => {
                const selected = field.value === type.id
                const color = getMediaColor(type.color)
                return (
                  <Button
                    key={type.id}
                    type="button"
                    variant="outline"
                    aria-pressed={selected}
                    className={cn(
                      'relative h-auto min-h-20 flex-col items-center justify-center gap-1 rounded-xl border-2 p-3 text-center whitespace-normal',
                      selected ? color.soft : color.surface,
                      selected && 'ring-2 ring-current ring-offset-1',
                    )}
                    onClick={() => field.onChange(type.id)}
                  >
                    {selected ? (
                      <Check
                        aria-hidden="true"
                        className="absolute top-2 right-2 size-3.5"
                      />
                    ) : null}
                    <span className="text-sm font-semibold">{type.name}</span>
                    <span className="text-[11px] font-normal opacity-80">
                      {requirementsLabel(type)}
                    </span>
                  </Button>
                )
              })}
          </div>
          {fieldState.error ? (
            <p className="text-xs text-destructive">
              {fieldState.error.message}
            </p>
          ) : null}
        </fieldset>
      )}
    />
  )
}

export function MediaBasicFields({
  register,
  control,
  errors,
  types,
}: {
  register: UseFormRegister<MediaFormValues>
  control: Control<MediaFormValues>
  errors: FieldErrors<MediaFormValues>
  types: MediaType[]
}) {
  const mediaTypeId = useWatch({ control, name: 'mediaTypeId' })
  const selectedType = types.find((type) => type.id === mediaTypeId)
  return (
    <>
      <MediaTypePicker control={control} types={types} />
      <FormField
        id="media-identifier"
        label={
          selectedType?.requiresIdentifier
            ? 'Folio o identificador'
            : 'Folio o identificador (opcional)'
        }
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
