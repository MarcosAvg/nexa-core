import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Check } from 'lucide-react'
import { Controller, useForm, type Control } from 'react-hook-form'
import { toast } from 'sonner'

import { FormActions } from '@/components/shared/form-actions'
import { FormField } from '@/components/shared/form-field'
import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Textarea } from '@/components/ui/textarea'
import type { Building } from '@/features/structure'
import { MEDIA_COLORS } from '@/lib/media-colors'
import { cn } from '@/lib/utils'
import { createMediaType, updateMediaType } from '../api/media-api'
import { schema, type FormValues } from './media-type-schema'
import { ScopeField } from './media-type-scope-field'
import type { MediaType } from '../schemas'

const DEFAULT_VALUES: FormValues = {
  name: '',
  description: '',
  color: MEDIA_COLORS[0].id,
  isActive: true,
  buildingIds: [],
  floorIds: [],
  specialAccessIds: [],
  requiresProgramming: false,
  requiresResponsiva: true,
  requiresIdentifier: false,
}

function nextColor(types: MediaType[]) {
  const used = new Set(types.map((type) => type.color))
  return MEDIA_COLORS.find((option) => !used.has(option.id))?.id ?? 'slate'
}

function defaultValues(
  item: MediaType | null,
  existingTypes: MediaType[],
): FormValues {
  if (!item) {
    return { ...DEFAULT_VALUES, color: nextColor(existingTypes) }
  }
  return {
    ...DEFAULT_VALUES,
    name: item.name,
    description: item.description ?? '',
    color: item.color,
    isActive: item.isActive,
    buildingIds: item.buildingIds,
    floorIds: item.floorIds,
    specialAccessIds: item.specialAccessIds,
    requiresProgramming: item.requiresProgramming,
    requiresResponsiva: item.requiresResponsiva,
    requiresIdentifier: item.requiresIdentifier,
  }
}

function ColorField({ control }: { control: Control<FormValues> }) {
  return (
    <Controller
      control={control}
      name="color"
      render={({ field }) => (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">Color del medio</legend>
          <div className="flex flex-wrap gap-2">
            {MEDIA_COLORS.map((option) => {
              const selected = field.value === option.id
              return (
                <Button
                  key={option.id}
                  type="button"
                  variant="outline"
                  aria-pressed={selected}
                  className={cn(
                    'min-h-11 gap-2 rounded-lg border px-3',
                    selected ? option.selected : option.surface,
                  )}
                  onClick={() => field.onChange(option.id)}
                >
                  {option.label}
                  {selected ? (
                    <Check aria-hidden="true" className="size-3.5" />
                  ) : null}
                </Button>
              )
            })}
          </div>
        </fieldset>
      )}
    />
  )
}

function CatalogFields({
  register,
  control,
  errors,
  editing,
}: {
  register: ReturnType<typeof useForm<FormValues>>['register']
  control: Control<FormValues>
  errors: ReturnType<typeof useForm<FormValues>>['formState']['errors']
  editing: boolean
}) {
  return (
    <FormSection title="Datos generales">
      <FormField
        id="media-type-name"
        label="Nombre del tipo de medio"
        error={errors.name?.message}
        {...register('name')}
      />
      <div className="flex flex-col gap-2">
        <label htmlFor="media-type-description" className="text-sm font-medium">
          Descripción (opcional)
        </label>
        <Textarea id="media-type-description" {...register('description')} />
      </div>
      <ColorField control={control} />
      {editing ? (
        <div className="flex min-h-11 items-center gap-2 text-sm">
          <Checkbox id="media-type-active" {...register('isActive')} />
          <label htmlFor="media-type-active">Tipo de medio activo</label>
        </div>
      ) : null}
    </FormSection>
  )
}

function FlagsField({
  register,
}: {
  register: ReturnType<typeof useForm<FormValues>>['register']
}) {
  const flags = [
    ['requiresProgramming', 'Se debe programar antes de entregarlo'],
    ['requiresResponsiva', 'Requiere responsiva firmada al entregarlo'],
    ['requiresIdentifier', 'Cada medio debe tener un folio o identificador'],
  ] as const
  return (
    <FormSection title="Reglas de entrega">
      {flags.map(([key, label]) => (
        <label key={key} className="flex min-h-11 items-center gap-2 text-sm">
          <Checkbox id={`media-type-${key}`} {...register(key)} />
          {label}
        </label>
      ))}
    </FormSection>
  )
}

function useSaveMediaType(item: MediaType | null, onClose: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: FormValues) =>
      item ? updateMediaType(item.id, values) : createMediaType(values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['media'] })
      await queryClient.invalidateQueries({ queryKey: ['personnel'] })
      toast.success(item ? 'Tipo de medio actualizado' : 'Tipo de medio creado')
      onClose()
    },
  })
}

export function MediaTypeForm({
  item,
  buildings,
  existingTypes,
  onClose,
}: {
  item: MediaType | null
  buildings: Building[]
  existingTypes: MediaType[]
  onClose: () => void
}) {
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: defaultValues(item, existingTypes),
  })
  const mutation = useSaveMediaType(item, onClose)
  return (
    <Modal
      open
      onClose={onClose}
      title={item ? item.name : 'Nuevo tipo de medio'}
      description="Define cómo se identifica, se entrega y dónde puede usarse este tipo de medio."
      className="max-w-2xl"
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
      >
        <CatalogFields
          register={register}
          control={control}
          errors={errors}
          editing={Boolean(item)}
        />
        <FormSection title="Dónde puede usarse">
          <ScopeField
            buildings={buildings}
            control={control}
            setValue={setValue}
          />
        </FormSection>
        <FlagsField register={register} />
        <FormActions
          error={mutation.error}
          isPending={mutation.isPending}
          onCancel={onClose}
        />
      </form>
    </Modal>
  )
}
