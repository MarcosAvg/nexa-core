import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { MediaTypeLabel } from '@/components/shared/media-type-label'
import { Button } from '@/components/ui/button'
import {
  AvailableMediaResults,
  CreateAssignmentConfirmation,
  FolioFeedback,
  FolioSearchInput,
  type AvailableMediaOption,
} from '@/features/media'
import { getMediaColor } from '@/lib/media-colors'
import { ticketsKeys } from '@/lib/query-keys'
import { cn } from '@/lib/utils'
import {
  fetchTicketMediaOptions,
  type TicketMediaAssignment,
} from '../api/tickets-api'
import { useAssignmentPicker } from '../hooks/use-ticket-assignment'
import type { TicketOptions } from '../schemas'

type MediaTypeOption = TicketOptions['mediaTypes'][number]
type Picker = ReturnType<typeof useAssignmentPicker>

function SelectedCreationMedia({
  option,
  onClear,
}: {
  option: AvailableMediaOption
  onClear: () => void
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-2.5">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-sm font-semibold">
          {option.identifier ?? 'Sin folio'}
        </span>
        <MediaTypeLabel
          name={option.mediaTypeName}
          color={option.mediaTypeColor}
          variant="badge"
        />
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-11"
        onClick={onClear}
      >
        Cambiar medio
      </Button>
    </div>
  )
}

function CreationMediaConfirm({
  mediaType,
  personName,
  picker,
}: {
  mediaType: MediaTypeOption
  personName: string
  picker: Picker
}) {
  return (
    <div className="flex flex-col gap-2">
      <CreateAssignmentConfirmation
        identifier={picker.trimmed || 'Sin folio'}
        typeName={mediaType.name}
        personName={personName}
      />
      <Button
        type="button"
        variant="outline"
        className="min-h-11 self-start"
        onClick={() => picker.setConfirmCreate(false)}
      >
        Elegir otro
      </Button>
    </div>
  )
}

function CreationMediaLookup({
  mediaType,
  picker,
}: {
  mediaType: MediaTypeOption
  picker: Picker
}) {
  return (
    <>
      <FolioSearchInput
        value={picker.identifier}
        onChange={picker.changeIdentifier}
        placeholder="Busca folio disponible o escribe uno nuevo…"
      />
      <FolioFeedback
        mode="assign"
        search={picker.trimmed}
        loading={picker.checking}
        checked={picker.checked}
        exact={picker.exact}
        typeName={mediaType.name}
        canCreate={picker.canCreate}
      />
      <AvailableMediaResults
        items={picker.items}
        total={picker.total}
        page={picker.page}
        pageSize={picker.pageSize}
        loading={false}
        error={null}
        selectedId=""
        onSelect={picker.selectOption}
        onPageChange={picker.setPage}
      />
      {picker.canCreate ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11 self-start"
          onClick={() => picker.setConfirmCreate(true)}
        >
          {picker.trimmed ? 'Crear y asignar' : 'Crear sin folio'}
        </Button>
      ) : null}
    </>
  )
}

function CreationMediaOptions({
  mediaType,
  personName,
  picker,
}: {
  mediaType: MediaTypeOption
  personName: string
  picker: Picker
}) {
  if (picker.selection) {
    return (
      <SelectedCreationMedia
        option={picker.selection}
        onClear={picker.clearSelection}
      />
    )
  }
  if (picker.confirmCreate && picker.canCreate) {
    return (
      <CreationMediaConfirm
        mediaType={mediaType}
        personName={personName}
        picker={picker}
      />
    )
  }
  return <CreationMediaLookup mediaType={mediaType} picker={picker} />
}

function useCreationMediaSync(input: {
  mediaTypeId: string
  picker: Picker
  onChange: (mediaTypeId: string, value: TicketMediaAssignment | null) => void
}) {
  const { mediaTypeId, picker, onChange } = input
  const selectedId = picker.selection?.id ?? null
  const newIdentifier =
    !picker.selection && picker.confirmCreate && picker.canCreate
      ? picker.trimmed
      : null
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  })
  useEffect(() => {
    const value: TicketMediaAssignment | null = selectedId
      ? { mediaTypeId, mediaId: selectedId }
      : newIdentifier !== null
        ? { mediaTypeId, newMediaIdentifier: newIdentifier }
        : null
    onChangeRef.current(mediaTypeId, value)
  }, [mediaTypeId, selectedId, newIdentifier])
  return { selectedId, newIdentifier }
}

function CreationMediaHeader({
  mediaType,
  assigned,
}: {
  mediaType: MediaTypeOption
  assigned: boolean
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <MediaTypeLabel
        name={mediaType.name}
        color={mediaType.color}
        variant="badge"
      />
      <span className="text-xs text-muted-foreground">
        {assigned ? 'Medio asignado' : 'Sin medio asignado'}
      </span>
    </div>
  )
}

function CreationMediaFooter({
  noAvailable,
  onRemove,
}: {
  noAvailable: boolean
  onRemove?: () => void
}) {
  return (
    <>
      {noAvailable ? (
        <p className="text-xs text-warning-foreground">
          No hay medios disponibles de este tipo.{' '}
          {onRemove
            ? 'Puedes quitar los pisos de este tipo o resolver sin medio y anotarlo en la resolución.'
            : 'Puedes resolver sin medio y anotarlo en la resolución.'}
        </p>
      ) : null}
      {onRemove ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11 self-start"
          onClick={onRemove}
        >
          Quitar pisos de este tipo
        </Button>
      ) : null}
    </>
  )
}

export function CreationMediaBlock({
  ticketId,
  mediaType,
  personName,
  onChange,
  onRemoveFloors,
}: {
  ticketId: string
  mediaType: MediaTypeOption
  personName: string
  onChange: (mediaTypeId: string, value: TicketMediaAssignment | null) => void
  onRemoveFloors?: (mediaTypeId: string) => void
}) {
  const query = useQuery({
    queryKey: ticketsKeys.mediaOptions(ticketId, mediaType.id),
    queryFn: () => fetchTicketMediaOptions(ticketId, mediaType.id),
  })
  const picker = useAssignmentPicker(mediaType, query.data?.items ?? [])
  const { selectedId, newIdentifier } = useCreationMediaSync({
    mediaTypeId: mediaType.id,
    picker,
    onChange,
  })
  const color = getMediaColor(mediaType.color)
  const noAvailable = query.isSuccess && query.data.items.length === 0
  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-xl border border-border/60 p-3',
        color.subtle,
      )}
    >
      <CreationMediaHeader
        mediaType={mediaType}
        assigned={Boolean(selectedId || newIdentifier !== null)}
      />
      {query.error ? <ErrorAlert error={query.error} /> : null}
      {query.isLoading ? (
        <p className="text-xs text-muted-foreground">
          Buscando medios disponibles…
        </p>
      ) : (
        <CreationMediaOptions
          mediaType={mediaType}
          personName={personName}
          picker={picker}
        />
      )}
      <CreationMediaFooter
        noAvailable={noAvailable}
        onRemove={
          onRemoveFloors ? () => onRemoveFloors(mediaType.id) : undefined
        }
      />
    </div>
  )
}
