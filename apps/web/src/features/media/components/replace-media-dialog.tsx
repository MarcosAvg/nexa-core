import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { ButtonGrid } from '@/components/shared/button-grid'
import { ErrorAlert } from '@/components/shared/error-alert'
import { Modal } from '@/components/shared/modal'
import { Button } from '@/components/ui/button'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import {
  fetchAvailableMediaPage,
  replacePersonMedia,
  type AvailableMediaPage,
  type ReplaceMediaInput,
} from '../api/media-api'
import {
  DestinationSection,
  LockedTypeSection,
  ReplacementBanner,
  ReplacementInventoryList,
  ReplacementSearchInput,
  type Destination,
  type ReplaceableMedia,
} from './replace-media-dialog-parts'

function useAvailableReplacement(mediaTypeId: string, search: string) {
  const debouncedSearch = useDebouncedValue(search, 300)
  return useQuery({
    queryKey: ['media', 'available', mediaTypeId, debouncedSearch],
    queryFn: () =>
      fetchAvailableMediaPage({
        search: debouncedSearch,
        page: 1,
        mediaTypeId,
      }),
    enabled: Boolean(mediaTypeId),
  })
}

function availableView(
  data: AvailableMediaPage | undefined,
): AvailableMediaPage {
  if (!data) return { items: [], total: 0, page: 1, pageSize: 10 }
  return data
}

function useReplaceMutation(personId: string, onClose: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: ReplaceMediaInput) =>
      replacePersonMedia(personId, input),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['personnel'] }),
        queryClient.invalidateQueries({ queryKey: ['media'] }),
        queryClient.invalidateQueries({ queryKey: ['documents'] }),
      ])
      toast.success('Medio repuesto')
      onClose()
    },
  })
}

function useReplaceMediaDialog(
  media: ReplaceableMedia,
  personId: string,
  onClose: () => void,
) {
  const [oldMediaAction, setOldMediaAction] = useState<Destination>('retire')
  const [replacementId, setReplacementId] = useState('')
  const [search, setSearch] = useState('')
  const mutation = useReplaceMutation(personId, onClose)
  const available = useAvailableReplacement(media.mediaTypeId, search)
  const changeSearch = (value: string) => {
    setSearch(value)
    setReplacementId('')
  }
  const submit = () => {
    mutation.mutate({
      oldMediaId: media.id,
      replacementMediaId: replacementId,
      oldMediaAction,
    })
  }
  return {
    oldMediaAction,
    replacementId,
    search,
    available,
    mutation,
    canSubmit: Boolean(replacementId) && !mutation.isPending,
    changeSearch,
    setOldMediaAction,
    setReplacementId,
    submit,
  }
}

function ReplaceFooter({
  disabled,
  pending,
  error,
  onCancel,
  onSubmit,
}: {
  disabled: boolean
  pending: boolean
  error: unknown
  onCancel: () => void
  onSubmit: () => void
}) {
  return (
    <div className="flex flex-col gap-3">
      {error ? <ErrorAlert error={error} /> : null}
      <ButtonGrid columns={2} className="lg:justify-end">
        <Button
          type="button"
          variant="ghost"
          className="min-h-11"
          onClick={onCancel}
        >
          Cancelar
        </Button>
        <Button
          type="button"
          className="min-h-11 min-w-[120px] px-8"
          disabled={disabled}
          onClick={onSubmit}
        >
          {pending ? (
            <Loader2 aria-hidden="true" className="animate-spin" />
          ) : null}
          {pending ? 'Reponiendo…' : 'Reponer'}
        </Button>
      </ButtonGrid>
    </div>
  )
}

type ReplaceMediaDialogProps = {
  personId: string
  personName: string
  media: ReplaceableMedia
  onClose: () => void
}

export function ReplaceMediaDialog({
  personId,
  personName,
  media,
  onClose,
}: ReplaceMediaDialogProps) {
  const dialog = useReplaceMediaDialog(media, personId, onClose)
  const view = availableView(dialog.available.data)
  return (
    <Modal
      open
      onClose={onClose}
      title="Reponer medio"
      description={`Sustitución de ${media.mediaTypeName} · ${media.identifier ?? 'Sin folio'} · ${personName}`}
      className="max-w-xl"
      fullScreenOnMobile
    >
      <div className="flex flex-col gap-6">
        <ReplacementBanner media={media} />
        <LockedTypeSection media={media} />
        <DestinationSection
          value={dialog.oldMediaAction}
          onChange={dialog.setOldMediaAction}
        />
        <div className="flex flex-col gap-3">
          <ReplacementSearchInput
            value={dialog.search}
            onChange={dialog.changeSearch}
          />
          <ReplacementInventoryList
            mediaTypeName={media.mediaTypeName}
            items={view.items}
            total={view.total}
            loading={dialog.available.isFetching}
            error={dialog.available.error}
            selectedId={dialog.replacementId}
            onSelect={(item) => dialog.setReplacementId(item.id)}
          />
        </div>
        <ReplaceFooter
          disabled={!dialog.canSubmit}
          pending={dialog.mutation.isPending}
          error={dialog.mutation.error}
          onCancel={onClose}
          onSubmit={dialog.submit}
        />
      </div>
    </Modal>
  )
}
