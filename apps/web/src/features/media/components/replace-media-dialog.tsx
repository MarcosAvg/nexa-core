import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { FormActions } from '@/components/shared/form-actions'
import { FormSection } from '@/components/shared/form-section'
import { MediaTypeLabel } from '@/components/shared/media-type-label'
import { Modal } from '@/components/shared/modal'
import { Button } from '@/components/ui/button'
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

type Destination = 'return' | 'retire'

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
) {
  const [oldMediaAction, setOldMediaAction] = useState<Destination>('retire')
  const [replacementId, setReplacementId] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const mutation = useReplaceMutation(personId, onClose)
  const available = useAvailableReplacement(media.mediaTypeId, search, page)
  const changeSearch = (value: string) => {
    setSearch(value)
    setPage(1)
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
    setPage,
    setReplacementId,
    submit,
  }
}

function OldMediaSection({
  media,
  action,
  onActionChange,
}: {
  media: ReplaceableMedia
  action: Destination
  onActionChange: (value: Destination) => void
}) {
  return (
    <FormSection title="Medio a reponer">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 p-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">Reponiendo</span>
          <span className="font-semibold">
            {media.identifier ?? 'Sin folio'}
          </span>
        </div>
        <MediaTypeLabel
          name={media.mediaTypeName}
          color={media.mediaTypeColor}
          variant="badge"
        />
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Estado del medio anterior</span>
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant={action === 'retire' ? 'destructive' : 'outline'}
            aria-pressed={action === 'retire'}
            className="h-auto min-h-16 flex-col gap-0.5 px-3 py-2 whitespace-normal"
            onClick={() => onActionChange('retire')}
          >
            <span className="text-xs font-bold">Baja definitiva</span>
            <span className="text-[10px] font-normal opacity-75">
              Bloquear (robo/extravío)
            </span>
          </Button>
          <Button
            type="button"
            variant={action === 'return' ? 'success' : 'outline'}
            aria-pressed={action === 'return'}
            className="h-auto min-h-16 flex-col gap-0.5 px-3 py-2 whitespace-normal"
            onClick={() => onActionChange('return')}
          >
            <span className="text-xs font-bold">Disponible</span>
            <span className="text-[10px] font-normal opacity-75">
              Regresar a inventario
            </span>
          </Button>
        </div>
      </div>
    </FormSection>
  )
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
  const auth = useAuth()
  const canManage = auth.can('media.manage')
  const { submit, confirmDialog } = useReplaceMediaSubmit({
    canManage,
    mediaLabel: `${media.mediaTypeName} · ${media.identifier ?? 'Sin folio'}`,
    personName,
    destination:
      dialog.oldMediaAction === 'return'
        ? 'disponible'
        : 'dado de baja definitiva',
    canSubmit: dialog.canSubmit,
    onConfirm: dialog.submit,
  })
  return (
    <>
      <Modal
        open
        onClose={onClose}
        title="Reponer medio"
        description={`Sustitución de ${media.mediaTypeName} · ${media.identifier ?? 'Sin folio'} · ${personName}`}
        className="max-w-xl"
        fullScreenOnMobile
      >
        <form noValidate className="flex flex-col gap-4" onSubmit={submit}>
          <OldMediaSection
            media={media}
            action={dialog.oldMediaAction}
            onActionChange={dialog.setOldMediaAction}
          />
          <ReplacementSection
            mediaTypeName={media.mediaTypeName}
            available={dialog.available}
            replacementId={dialog.replacementId}
            search={dialog.search}
            onSearch={dialog.changeSearch}
            onPage={dialog.setPage}
            onSelect={dialog.setReplacementId}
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
