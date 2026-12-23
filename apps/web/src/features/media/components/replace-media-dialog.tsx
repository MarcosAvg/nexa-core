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
import type { PersonMedia, Personnel } from '@/features/personnel'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import {
  fetchAvailableMediaPage,
  replacePersonMedia,
  type AvailableMediaPage,
  type ReplaceMediaInput,
} from '../api/media-api'
import { AvailableMediaResults, FolioSearchInput } from './media-dialog-parts'

type Destination = '' | 'return' | 'retire'

function parseDestination(value: string): Destination {
  if (value === 'return' || value === 'retire') return value
  return ''
}

function useAvailableReplacement(
  oldMedia: PersonMedia | undefined,
  search: string,
  page: number,
) {
  const debouncedSearch = useDebouncedValue(search, 300)
  const mediaTypeId = oldMedia ? oldMedia.mediaTypeId : ''
  return useQuery({
    queryKey: ['media', 'available', mediaTypeId, debouncedSearch, page],
    queryFn: () =>
      fetchAvailableMediaPage({
        search: debouncedSearch,
        page,
        mediaTypeId: mediaTypeId || undefined,
      }),
    enabled: Boolean(oldMedia),
  })
}

function availableView(
  data: AvailableMediaPage | undefined,
): AvailableMediaPage {
  if (!data) {
    return { items: [], total: 0, page: 1, pageSize: 10 }
  }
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
  media: PersonMedia[],
  personId: string,
  onClose: () => void,
) {
  const [oldMediaId, setOldMediaId] = useState(
    media.length === 1 ? (media[0]?.id ?? '') : '',
  )
  const [oldMediaAction, setOldMediaAction] = useState<Destination>('')
  const [replacementId, setReplacementId] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const mutation = useReplaceMutation(personId, onClose)
  const oldMedia = media.find((item) => item.id === oldMediaId)
  const available = useAvailableReplacement(oldMedia, search, page)
  const canSubmit =
    Boolean(oldMedia) &&
    Boolean(replacementId) &&
    Boolean(oldMediaAction) &&
    !mutation.isPending
  const changeOld = (value: string) => {
    setOldMediaId(value)
    setReplacementId('')
    setSearch('')
    setPage(1)
  }
  const changeSearch = (value: string) => {
    setSearch(value)
    setPage(1)
    setReplacementId('')
  }
  const submit = () => {
    if (!oldMediaAction) return
    mutation.mutate({
      oldMediaId,
      replacementMediaId: replacementId,
      oldMediaAction,
    })
  }
  return {
    oldMedia,
    oldMediaId,
    oldMediaAction,
    replacementId,
    search,
    available,
    mutation,
    canSubmit,
    changeOld,
    changeSearch,
    setOldMediaAction,
    setPage,
    setReplacementId,
    submit,
  }
}

function OldMediaSection({
  media,
  oldMediaId,
  oldMediaAction,
  onChangeOld,
  onChangeAction,
}: {
  media: PersonMedia[]
  oldMediaId: string
  oldMediaAction: Destination
  onChangeOld: (value: string) => void
  onChangeAction: (value: Destination) => void
}) {
  return (
    <FormSection title="Medio a reponer">
      <div className="flex flex-col gap-2">
        <label htmlFor="replace-old-media" className="text-sm font-medium">
          Medio actual
        </label>
        <Select
          id="replace-old-media"
          value={oldMediaId}
          onChange={(event) => onChangeOld(event.target.value)}
        >
          <option value="">Selecciona un medio</option>
          {media.map((item) => (
            <option key={item.id} value={item.id}>
              {item.identifier ?? 'Sin folio'} · {item.mediaTypeName}
            </option>
          ))}
        </Select>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="replace-old-action" className="text-sm font-medium">
          Destino del medio anterior
        </label>
        <Select
          id="replace-old-action"
          value={oldMediaAction}
          onChange={(event) =>
            onChangeAction(parseDestination(event.target.value))
          }
        >
          <option value="">Selecciona una opción</option>
          <option value="return">Disponible</option>
          <option value="retire">Baja definitiva</option>
        </Select>
      </div>
    </FormSection>
  )
}

function ReplacementSection({
  oldMedia,
  available,
  replacementId,
  search,
  onSearch,
  onPage,
  onSelect,
}: {
  oldMedia: PersonMedia | undefined
  available: ReturnType<typeof useAvailableReplacement>
  replacementId: string
  search: string
  onSearch: (value: string) => void
  onPage: (page: number) => void
  onSelect: (id: string) => void
}) {
  if (!oldMedia) {
    return (
      <p className="text-sm text-muted-foreground">
        Selecciona el medio actual para ver los reemplazos disponibles del mismo
        tipo.
      </p>
    )
  }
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

type ReplaceMediaDialogProps = {
  person: Personnel
  media: PersonMedia[]
  onClose: () => void
}

export function ReplaceMediaDialog({
  person,
  media,
  onClose,
}: ReplaceMediaDialogProps) {
  const dialog = useReplaceMediaDialog(media, person.id, onClose)
  return (
    <Modal
      open
      onClose={onClose}
      title="Reponer medio"
      description={`${person.firstName} ${person.lastName}`}
      className="max-w-xl"
      fullScreenOnMobile
    >
      <div className="flex flex-col gap-4">
        <OldMediaSection
          media={media}
          oldMediaId={dialog.oldMediaId}
          oldMediaAction={dialog.oldMediaAction}
          onChangeOld={dialog.changeOld}
          onChangeAction={dialog.setOldMediaAction}
        />
        <ReplacementSection
          oldMedia={dialog.oldMedia}
          available={dialog.available}
          replacementId={dialog.replacementId}
          search={dialog.search}
          onSearch={dialog.changeSearch}
          onPage={dialog.setPage}
          onSelect={dialog.setReplacementId}
        />
        {dialog.mutation.error ? (
          <ErrorAlert error={dialog.mutation.error} />
        ) : null}
        <ButtonGrid columns={2} className="lg:justify-end">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={onClose}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            className="min-h-11"
            disabled={!dialog.canSubmit}
            onClick={dialog.submit}
          >
            <RefreshCw aria-hidden="true" />
            {dialog.mutation.isPending ? 'Reponiendo…' : 'Reponer'}
          </Button>
        </ButtonGrid>
      </div>
    </Modal>
  )
}
