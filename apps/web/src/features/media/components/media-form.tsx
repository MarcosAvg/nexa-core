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
})

function initialValues(
  item: Media | null,
  types: MediaType[],
): MediaFormValues {
  if (!item) {
    return {
      mediaTypeId: types.find((type) => type.isActive)?.id ?? '',
      identifier: '',
    }
  }
  return {
    mediaTypeId: item.mediaTypeId,
    identifier: item.identifier ?? '',
  }
}

function saveMedia(item: Media | null, values: MediaFormValues) {
  const payload = {
    mediaTypeId: values.mediaTypeId,
    identifier: values.identifier || null,
  }
  return item ? updateMedia(item.id, payload) : createMedia(payload)
}

function isLookupComplete(input: {
  trimmed: string
  debounced: string
  mediaTypeId: string
  isFetching: boolean
  isSuccess: boolean
}) {
  return Boolean(
    input.trimmed &&
    input.mediaTypeId &&
    input.debounced === input.trimmed &&
    !input.isFetching &&
    input.isSuccess,
  )
}

function useDuplicateMedia(
  item: Media | null,
  identifier: string,
  mediaTypeId: string,
) {
  const trimmed = identifier.trim()
  const debounced = useDebouncedValue(trimmed, 300)
  const query = useQuery({
    queryKey: ['media', 'lookup', debounced, mediaTypeId],
    queryFn: () =>
      lookupMediaByIdentifier({
        identifier: debounced,
        mediaTypeId,
      }),
    enabled: debounced.length > 0 && Boolean(mediaTypeId),
  })
  const duplicate = query.data && query.data.id !== item?.id ? query.data : null
  const checking =
    trimmed.length > 0 && (debounced !== trimmed || query.isFetching)
  const checked = isLookupComplete({
    trimmed,
    debounced,
    mediaTypeId,
    isFetching: query.isFetching,
    isSuccess: query.isSuccess,
  })
  return { duplicate, checking, checked, trimmed }
}

function FolioNotice({
  item,
  identifier,
  checking,
  checked,
  duplicate,
}: {
  item: Media | null
  identifier: string
  checking: boolean
  checked: boolean
  duplicate: Media | null
}) {
  if (!identifier) return null
  if (checking) {
    return (
      <p role="status" className="text-xs text-muted-foreground">
        Buscando folio…
      </p>
    )
  }
  if (duplicate) {
    return (
      <p
        role="status"
        className="rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive"
      >
        <strong>Folio en uso.</strong> Ya existe un medio de este tipo con ese
        folio en estado{' '}
        <strong>
          {mediaStatusLabels[duplicate.status] ?? duplicate.status}
        </strong>
        .
      </p>
    )
  }
  if (!item && checked) {
    return (
      <p
        role="status"
        className="rounded-lg border border-success/30 bg-success/10 p-2.5 text-xs text-success"
      >
        <strong>Folio nuevo.</strong> Este folio está disponible y puede
        crearse.
      </p>
    )
  }
  return null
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
  const lookup = useDuplicateMedia(item, identifier, mediaTypeId)
  const mutation = useMutation({
    mutationFn: (values: MediaFormValues) => saveMedia(item, values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['media'] })
      toast.success(item ? 'Medio actualizado' : 'Medio creado')
      onClose()
    },
  })
  return {
    register,
    control,
    handleSubmit,
    errors,
    lookup,
    mutation,
  }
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
          <FolioNotice
            item={item}
            identifier={form.lookup.trimmed}
            checking={form.lookup.checking}
            checked={form.lookup.checked}
            duplicate={form.lookup.duplicate}
          />
        </FormSection>
        <FormActions
          error={form.mutation.error}
          isPending={form.mutation.isPending}
          disabled={form.lookup.checking || Boolean(form.lookup.duplicate)}
          submitLabel={item ? 'Guardar' : 'Crear medio'}
          onCancel={onClose}
        />
      </form>
    </Modal>
  )
}
