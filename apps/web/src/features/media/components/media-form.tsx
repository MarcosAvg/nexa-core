import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { FormActions } from '@/components/shared/form-actions'
import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import {
  createMedia,
  lookupMediaByIdentifier,
  updateMedia,
} from '../api/media-api'
import { mediaStatusLabels } from '../domain/labels'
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

function useDuplicateMedia(
  item: Media | null,
  identifier: string,
  mediaTypeId: string,
) {
  const debounced = useDebouncedValue(identifier.trim(), 300)
  const query = useQuery({
    queryKey: ['media', 'lookup', debounced, mediaTypeId],
    queryFn: () =>
      lookupMediaByIdentifier({
        identifier: debounced,
        mediaTypeId,
      }),
    enabled: debounced.length > 0 && Boolean(mediaTypeId),
  })
  const duplicate = query.data ?? null
  return duplicate && duplicate.id !== item?.id ? duplicate : null
}

function DuplicateNotice({ media }: { media: Media }) {
  return (
    <p
      role="status"
      className="rounded-lg border border-warning/30 bg-warning/15 p-2.5 text-xs text-warning-foreground"
    >
      Ya existe un medio de este tipo con ese folio en estado{' '}
      <strong>{mediaStatusLabels[media.status] ?? media.status}</strong>.
    </p>
  )
}

function useMediaForm(
  item: Media | null,
  types: MediaType[],
  onClose: () => void,
) {
  const queryClient = useQueryClient()
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<MediaFormValues>({
    resolver: zodResolver(schema),
    defaultValues: initialValues(item, types),
  })
  const identifier = useWatch({ control, name: 'identifier' })
  const mediaTypeId = useWatch({ control, name: 'mediaTypeId' })
  const duplicate = useDuplicateMedia(item, identifier, mediaTypeId)
  const mutation = useMutation({
    mutationFn: (values: MediaFormValues) => saveMedia(item, values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['media'] })
      toast.success(item ? 'Medio actualizado' : 'Medio creado')
      onClose()
    },
  })
  return { register, control, handleSubmit, errors, duplicate, mutation }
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
  const form = useMediaForm(item, types, onClose)
  return (
    <Modal
      open
      onClose={onClose}
      title={item ? 'Editar medio' : 'Nuevo medio'}
      description={
        item
          ? 'Actualiza los datos del medio.'
          : 'Registra un nuevo medio en el inventario.'
      }
      className="max-w-xl"
      fullScreenOnMobile
    >
      <form
        noValidate
        className="flex flex-col gap-3"
        onSubmit={form.handleSubmit((values) => form.mutation.mutate(values))}
      >
        <FormSection title="Datos del medio" className="gap-3 p-3">
          <MediaBasicFields
            register={form.register}
            control={form.control}
            errors={form.errors}
            types={types}
          />
          {form.duplicate ? <DuplicateNotice media={form.duplicate} /> : null}
        </FormSection>
        <FormActions
          error={form.mutation.error}
          isPending={form.mutation.isPending}
          submitLabel={item ? 'Guardar' : 'Crear medio'}
          onCancel={onClose}
        />
      </form>
    </Modal>
  )
}
