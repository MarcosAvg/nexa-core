import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { ButtonGrid } from '@/components/shared/button-grid'
import { ErrorAlert } from '@/components/shared/error-alert'
import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import {
  fetchAvailableMediaPage,
  replacePersonMedia,
  type AvailableMediaPage,
  type ReplaceMediaInput,
} from '../api/media-api'
import { AvailableMediaResults, FolioSearchInput } from './media-dialog-parts'

type Destination = '' | 'return' | 'retire'

type ReplaceableMedia = {
  id: string
  identifier: string | null
  mediaTypeId: string
  mediaTypeName: string
}

function parseDestination(value: string): Destination {
  if (value === 'return' || value === 'retire') return value
  return ''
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
  const [oldMediaAction, setOldMediaAction] = useState<Destination>('')
  const [replacementId, setReplacementId] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const mutation = useReplaceMutation(personId, onClose)
  const available = useAvailableReplacement(media.mediaTypeId, search, page)
  const canSubmit =
    Boolean(replacementId) && Boolean(oldMediaAction) && !mutation.isPending
  const changeSearch = (value: string) => {
    setSearch(value)
    setPage(1)
    setReplacementId('')
  }
  const submit = () => {
    if (!oldMediaAction) return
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
    canSubmit,
    changeSearch,
    setOldMediaAction,
    setPage,
    setReplacementId,
    submit,
  }
}

function ReplacementSection({
  available,
  replacementId,
  search,
  onSearch,
  onPage,
  onSelect,
}: {
  available: ReturnType<typeof useAvailableReplacement>
  replacementId: string
  search: string
  onSearch: (value: string) => void
  onPage: (page: number) => void
  onSelect: (id: string) => void
}) {
  const view = availableView(available.data)
  return (
    <FormSection title="Medio de reemplazo">
      <FolioSearchInput
        value={search}
        placeholder="Buscar medio disponible…"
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
    <>
      {error ? <ErrorAlert error={error} /> : null}
      <ButtonGrid columns={2} className="lg:justify-end">
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={onCancel}
        >
          Cancelar
        </Button>
        <Button
          type="button"
          className="min-h-11"
          disabled={disabled}
          onClick={onSubmit}
        >
          <RefreshCw aria-hidden="true" />
          {pending ? 'Reponiendo…' : 'Reponer'}
        </Button>
      </ButtonGrid>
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
  const dialog = useReplaceMediaDialog(media, personId, onClose)
  return (
    <Modal
      open
      onClose={onClose}
      title="Reponer medio"
      description={personName}
      className="max-w-xl"
      fullScreenOnMobile
    >
      <div className="flex flex-col gap-4">
        <FormSection title="Medio a reponer">
          <p className="rounded-lg border bg-muted/40 p-3 text-sm font-medium">
            {media.identifier ?? 'Sin folio'} · {media.mediaTypeName}
          </p>
          <div className="flex flex-col gap-2">
            <label htmlFor="replace-old-action" className="text-sm font-medium">
              Destino del medio anterior
            </label>
            <Select
              id="replace-old-action"
              value={dialog.oldMediaAction}
              onChange={(event) =>
                dialog.setOldMediaAction(parseDestination(event.target.value))
              }
            >
              <option value="">Selecciona una opción</option>
              <option value="return">Disponible</option>
              <option value="retire">Baja definitiva</option>
            </Select>
          </div>
        </FormSection>
        <ReplacementSection
          available={dialog.available}
          replacementId={dialog.replacementId}
          search={dialog.search}
          onSearch={dialog.changeSearch}
          onPage={dialog.setPage}
          onSelect={dialog.setReplacementId}
        />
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
