import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { FormActions } from '@/components/shared/form-actions'
import { FormField } from '@/components/shared/form-field'
import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import { Checkbox } from '@/components/ui/checkbox'
import { Textarea } from '@/components/ui/textarea'
import { AccessNodeSelector, type LocationNode } from '@/features/structure'
import { createMediaType, updateMediaType } from '../api/media-api'
import type { MediaType } from '../schemas'

const schema = z.object({
  name: z.string().trim().min(1, 'Ingresa el nombre').max(160),
  description: z.string().trim().max(500),
  isActive: z.boolean(),
  accessNodeIds: z.array(z.string().uuid()),
})

type FormValues = z.infer<typeof schema>

function defaultValues(item: MediaType | null): FormValues {
  return {
    name: item?.name ?? '',
    description: item?.description ?? '',
    isActive: item?.isActive ?? true,
    accessNodeIds: item?.accessNodeIds ?? [],
  }
}

function CatalogFields({
  register,
  errors,
  editing,
}: {
  register: ReturnType<typeof useForm<FormValues>>['register']
  errors: ReturnType<typeof useForm<FormValues>>['formState']['errors']
  editing: boolean
}) {
  return (
    <FormSection title="Catálogo">
      <FormField
        id="media-type-name"
        label="Nombre"
        error={errors.name?.message}
        {...register('name')}
      />
      <div className="flex flex-col gap-2">
        <label htmlFor="media-type-description" className="text-sm font-medium">
          Descripción
        </label>
        <Textarea id="media-type-description" {...register('description')} />
      </div>
      {editing ? (
        <div className="flex min-h-11 items-center gap-2 text-sm">
          <Checkbox id="media-type-active" {...register('isActive')} />
          <label htmlFor="media-type-active">Activo</label>
        </div>
      ) : null}
    </FormSection>
  )
}

function ScopeField({
  nodes,
  control,
}: {
  nodes: LocationNode[]
  control: ReturnType<typeof useForm<FormValues>>['control']
}) {
  return (
    <Controller
      control={control}
      name="accessNodeIds"
      render={({ field }) => (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">Ubicaciones permitidas</p>
          <p className="text-xs text-muted-foreground">
            Nodos con control de acceso donde puede utilizarse este tipo.
          </p>
          <AccessNodeSelector
            nodes={nodes}
            selected={field.value}
            onChange={field.onChange}
          />
        </div>
      )}
    />
  )
}

function useSaveMediaType(item: MediaType | null, onClose: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: FormValues) =>
      item
        ? updateMediaType(item.id, values)
        : createMediaType({
            name: values.name,
            description: values.description,
            accessNodeIds: values.accessNodeIds,
          }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['media'] })
      await queryClient.invalidateQueries({ queryKey: ['personnel'] })
      toast.success(item ? 'Tipo actualizado' : 'Tipo creado')
      onClose()
    },
  })
}

export function MediaTypeForm({
  item,
  nodes,
  onClose,
}: {
  item: MediaType | null
  nodes: LocationNode[]
  onClose: () => void
}) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: defaultValues(item),
  })
  const mutation = useSaveMediaType(item, onClose)
  return (
    <Modal open onClose={onClose} title={item ? item.name : 'Nuevo tipo'}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
      >
        <CatalogFields
          register={register}
          errors={errors}
          editing={Boolean(item)}
        />
        <FormSection title="Acceso">
          <ScopeField nodes={nodes} control={control} />
        </FormSection>
        <FormActions
          error={mutation.error}
          isPending={mutation.isPending}
          onCancel={onClose}
        />
      </form>
    </Modal>
  )
}
