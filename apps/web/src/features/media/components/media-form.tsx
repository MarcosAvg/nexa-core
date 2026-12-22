import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { FormActions } from '@/components/shared/form-actions'
import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import { createMedia, updateMedia } from '../api/media-api'
import type { Media, MediaType } from '../schemas'
import { MediaBasicFields, type MediaFormValues } from './media-form-fields'

const schema = z.object({
  mediaTypeId: z.string().uuid('Selecciona un tipo de medio'),
  identifier: z.string().trim().max(200),
  notes: z.string().trim().max(2000),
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
    }
  }
  return {
    mediaTypeId: item.mediaTypeId,
    identifier: item.identifier ?? '',
    notes: item.notes ?? '',
  }
}

function saveMedia(item: Media | null, values: MediaFormValues) {
  const payload = {
    mediaTypeId: values.mediaTypeId,
    identifier: values.identifier || null,
    notes: values.notes || null,
  }
  return item ? updateMedia(item.id, payload) : createMedia(payload)
}

export function MediaForm({
  item,
  types,
  onClose,
}: {
  item: Media | null
  types: MediaType[]
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const {
    register,
    handleSubmit,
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
        <FormActions
          error={mutation.error}
          isPending={mutation.isPending}
          onCancel={onClose}
        />
      </form>
    </Modal>
  )
}
