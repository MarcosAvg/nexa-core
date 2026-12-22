import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Controller, useForm, type Control } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { FormActions } from '@/components/shared/form-actions'
import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import type { LocationNode } from '@/features/structure'
import { createMedia, updateMedia } from '../api/media-api'
import type { Media, MediaType } from '../schemas'
import { MediaBasicFields, type MediaFormValues } from './media-form-fields'
import { MediaNodeSelector } from './media-node-selector'

const schema = z.object({
  mediaTypeId: z.string().uuid('Selecciona un tipo de medio'),
  identifier: z.string().trim().max(200),
  notes: z.string().trim().max(2000),
  permissionNodeIds: z
    .array(z.string().uuid())
    .min(1, 'Selecciona al menos un nodo con control de acceso'),
})

function initialValues(
  item: Media | null,
  types: MediaType[],
): MediaFormValues {
  if (!item) {
    return {
      mediaTypeId: types.find((type) => type.isActive)?.id ?? '',
      identifier: '',
      notes: '',
      permissionNodeIds: [],
    }
  }
  return {
    mediaTypeId: item.mediaTypeId,
    identifier: item.identifier ?? '',
    notes: item.notes ?? '',
    permissionNodeIds: item.permissionNodeIds,
  }
}

function saveMedia(item: Media | null, values: MediaFormValues) {
  const payload = {
    mediaTypeId: values.mediaTypeId,
    identifier: values.identifier || null,
    notes: values.notes || null,
    permissionNodeIds: values.permissionNodeIds,
  }
  return item ? updateMedia(item.id, payload) : createMedia(payload)
}

function PermissionNodesController({
  control,
  nodes,
}: {
  control: Control<MediaFormValues>
  nodes: LocationNode[]
}) {
  return (
    <Controller
      control={control}
      name="permissionNodeIds"
      render={({ field, fieldState }) => (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">Permisos de acceso</p>
          <MediaNodeSelector
            nodes={nodes}
            selected={field.value}
            onChange={field.onChange}
          />
          {fieldState.error ? (
            <p className="text-xs text-destructive">
              {fieldState.error.message}
            </p>
          ) : null}
        </div>
      )}
    />
  )
}

export function MediaForm({
  item,
  types,
  nodes,
  onClose,
}: {
  item: Media | null
  types: MediaType[]
  nodes: LocationNode[]
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<MediaFormValues>({
    resolver: zodResolver(schema),
    defaultValues: initialValues(item, types),
  })
  const mutation = useMutation({
    mutationFn: (values: MediaFormValues) => saveMedia(item, values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['media'] })
      toast.success(item ? 'Medio actualizado' : 'Medio creado')
      onClose()
    },
  })
  return (
    <Modal open onClose={onClose} title={item ? 'Editar medio' : 'Nuevo medio'}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
      >
        <FormSection title="Datos del medio">
          <MediaBasicFields register={register} errors={errors} types={types} />
        </FormSection>
        <FormSection title="Permisos de acceso">
          {item?.status === 'retired' ? (
            <p className="text-xs text-muted-foreground">
              Un medio dado de baja conserva sus permisos sin cambios.
            </p>
          ) : (
            <PermissionNodesController control={control} nodes={nodes} />
          )}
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
