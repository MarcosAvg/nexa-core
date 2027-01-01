import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { FormActions } from '@/components/shared/form-actions'
import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import { useAuth } from '@/features/auth'
import { useReplaceMediaSubmit } from './replace-media-confirm'
import { notifyTicketCreated } from '@/lib/ticket-notice'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import {
  fetchAvailableMediaPage,
  replacePersonMedia,
  type AvailableMediaPage,
  type ReplaceMediaInput,
} from '../api/media-api'
import { AvailableMediaResults, FolioSearchInput } from './media-dialog-parts'
import {
  ReplacementOldMediaSection,
  ReplacementRequestFields,
  type MediaDestination,
  type ReplacementReason,
} from './media-replacement-parts'

type ReplaceableMedia = {
  id: string
  identifier: string | null
  mediaTypeId: string
  mediaTypeName: string
  mediaTypeColor: string
}

function useAvailableReplacement(
  mediaTypeId: string,
  search: string,
  page: number,
) {
  const debouncedSearch = useDebouncedValue(search, 300)
  return useQuery({
    queryKey: ['media', 'available', mediaTypeId, debouncedSearch, page],
    queryFn: () =>
      fetchAvailableMediaPage({
        search: debouncedSearch,
        page,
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
    onSuccess: async (outcome) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['personnel'] }),
        queryClient.invalidateQueries({ queryKey: ['media'] }),
        queryClient.invalidateQueries({ queryKey: ['documents'] }),
        queryClient.invalidateQueries({ queryKey: ['tickets'] }),
      ])
      if (outcome.kind === 'ticket') {
        notifyTicketCreated('Tiquet de reposición creado', outcome.duplicates)
      } else {
        toast.success('Medio repuesto')
      }
      onClose()
    },
  })
}

function useReplaceMediaDialog(
  media: ReplaceableMedia,
  personId: string,
  onClose: () => void,
  canManage: boolean,
) {
  const [oldMediaAction, setOldMediaAction] =
    useState<MediaDestination>('retire')
  const [replacementId, setReplacementId] = useState('')
  const [reason, setReason] = useState<ReplacementReason | ''>('')
  const [description, setDescription] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const mutation = useReplaceMutation(personId, onClose)
  const available = useAvailableReplacement(
    canManage ? media.mediaTypeId : '',
    search,
    page,
  )
  const changeSearch = (value: string) => {
    setSearch(value)
    setPage(1)
    setReplacementId('')
  }
  const submit = () => {
    mutation.mutate(
      canManage
        ? {
            oldMediaId: media.id,
            replacementMediaId: replacementId,
            oldMediaAction,
          }
        : {
            oldMediaId: media.id,
            reason: reason || undefined,
            description: description.trim() || null,
          },
    )
  }
  return {
    oldMediaAction,
    replacementId,
    reason,
    description,
    search,
    available,
    mutation,
    canSubmit:
      (canManage ? Boolean(replacementId) : reason !== '') &&
      !mutation.isPending,
    changeSearch,
    setOldMediaAction,
    setReason,
    setDescription,
    setPage,
    setReplacementId,
    submit,
  }
}

function ReplacementSection({
  mediaTypeName,
  available,
  replacementId,
  search,
  onSearch,
  onPage,
  onSelect,
}: {
  mediaTypeName: string
  available: ReturnType<typeof useAvailableReplacement>
  replacementId: string
  search: string
  onSearch: (value: string) => void
  onPage: (page: number) => void
  onSelect: (id: string) => void
}) {
  const view = availableView(available.data)
  return (
    <FormSection
      title="Medio de reemplazo"
      description={`Busca un medio disponible del tipo ${mediaTypeName}.`}
    >
      <FolioSearchInput
        value={search}
        placeholder="Ingresa folio para buscar…"
        onChange={onSearch}
      />
      <AvailableMediaResults
        items={view.items}
        total={view.total}
        page={view.page}
        pageSize={view.pageSize}
        loading={available.isFetching}
        error={available.error}
        selectedId={replacementId}
        onSelect={(option) => onSelect(option.id)}
        onPageChange={onPage}
      />
    </FormSection>
  )
}

function ReplaceMediaFields({
  media,
  dialog,
  canManage,
}: {
  media: ReplaceableMedia
  dialog: ReturnType<typeof useReplaceMediaDialog>
  canManage: boolean
}) {
  return (
    <>
      <ReplacementOldMediaSection
        media={media}
        action={canManage ? dialog.oldMediaAction : undefined}
        onActionChange={canManage ? dialog.setOldMediaAction : undefined}
      />
      {canManage ? (
        <ReplacementSection
          mediaTypeName={media.mediaTypeName}
          available={dialog.available}
          replacementId={dialog.replacementId}
          search={dialog.search}
          onSearch={dialog.changeSearch}
          onPage={dialog.setPage}
          onSelect={dialog.setReplacementId}
        />
      ) : (
        <ReplacementRequestFields
          reason={dialog.reason}
          onReasonChange={dialog.setReason}
          description={dialog.description}
          onDescriptionChange={dialog.setDescription}
        />
      )}
    </>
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
  const auth = useAuth()
  const canManage = auth.can('media.manage')
  const dialog = useReplaceMediaDialog(media, personId, onClose, canManage)
  const { submit, confirmDialog } = useReplaceMediaSubmit({
    canManage,
    mediaLabel: `${media.mediaTypeName} · ${media.identifier ?? 'Sin folio'}`,
    personName,
    destination:
      dialog.oldMediaAction === 'return' ? 'disponible' : 'dado de baja',
    canSubmit: dialog.canSubmit,
    onConfirm: dialog.submit,
  })
  return (
    <>
      <Modal
        open
        onClose={onClose}
        title={canManage ? 'Reponer medio' : 'Solicitar reposición'}
        description={`Sustitución de ${media.mediaTypeName} · ${media.identifier ?? 'Sin folio'} · ${personName}`}
        className="max-w-xl"
        fullScreenOnMobile
      >
        <form noValidate className="flex flex-col gap-4" onSubmit={submit}>
          <ReplaceMediaFields
            media={media}
            dialog={dialog}
            canManage={canManage}
          />
          <FormActions
            error={dialog.mutation.error}
            isPending={dialog.mutation.isPending}
            disabled={!dialog.canSubmit}
            submitLabel={canManage ? 'Reponer' : 'Solicitar reposición'}
            pendingLabel={canManage ? 'Reponiendo…' : 'Enviando solicitud…'}
            onCancel={onClose}
          />
        </form>
      </Modal>
      {confirmDialog}
    </>
  )
}
