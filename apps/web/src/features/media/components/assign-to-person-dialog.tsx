import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { ButtonGrid } from '@/components/shared/button-grid'
import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import { PaginationControls } from '@/components/shared/pagination-controls'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { Personnel } from '@/features/personnel'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import {
  assignMedia,
  fetchAvailableMediaPage,
  type AvailableMediaOption,
} from '../api/media-api'

function AccessPreview({
  option,
  person,
}: {
  option: AvailableMediaOption
  person: Personnel
}) {
  const floors = person.floorAccess
    .filter((item) => item.mediaTypeId === option.mediaTypeId)
    .map((item) => `${item.buildingName} · ${item.floorName}`)
  const specials = person.specialAccesses
    .filter((item) => option.typeBuildingIds.includes(item.buildingId))
    .map((item) => item.name)
  const items = [...floors, ...specials]
  if (items.length === 0) {
    return (
      <p className="text-sm text-warning-foreground">
        Este medio no otorgará accesos con el perfil actual.
      </p>
    )
  }
  return (
    <p className="text-sm text-muted-foreground">
      Al entregarse habilitará: {items.join(', ')}.
    </p>
  )
}

function MediaOptionsList({
  items,
  isLoading,
  error,
  value,
  onChange,
}: {
  items: AvailableMediaOption[]
  isLoading: boolean
  error: unknown
  value: string
  onChange: (option: AvailableMediaOption) => void
}) {
  if (error) return <ErrorAlert error={error} />
  if (isLoading && items.length === 0) {
    return <p className="text-sm text-muted-foreground">Buscando medios…</p>
  }
  if (items.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No hay medios disponibles con esa búsqueda.
      </p>
    )
  }
  return (
    <div className="flex max-h-64 flex-col gap-2 overflow-y-auto pr-1">
      {items.map((item) => (
        <Button
          key={item.id}
          type="button"
          variant={value === item.id ? 'default' : 'outline'}
          aria-pressed={value === item.id}
          className="min-h-11 justify-start"
          onClick={() => onChange(item)}
        >
          {item.label}
        </Button>
      ))}
    </div>
  )
}

function MediaPicker({
  value,
  onChange,
  person,
}: {
  value: AvailableMediaOption | null
  onChange: (option: AvailableMediaOption | null) => void
  person: Personnel
}) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const debouncedSearch = useDebouncedValue(search, 300)
  const query = useQuery({
    queryKey: ['media', 'available-page', debouncedSearch, page],
    queryFn: () => fetchAvailableMediaPage({ search: debouncedSearch, page }),
  })
  const data = query.data
  return (
    <FormSection title="Medio disponible">
      <p className="text-sm text-muted-foreground">
        La entrega se registra después con la responsiva.
      </p>
      <Input
        type="search"
        aria-label="Buscar medio disponible"
        placeholder="Buscar por folio o tipo…"
        value={search}
        onChange={(event) => {
          setSearch(event.target.value)
          setPage(1)
        }}
      />
      <MediaOptionsList
        items={data?.items ?? []}
        isLoading={query.isFetching}
        error={query.error}
        value={value?.id ?? ''}
        onChange={onChange}
      />
      {data ? (
        <PaginationControls
          page={data.page}
          pageSize={data.pageSize}
          total={data.total}
          onPageChange={setPage}
        />
      ) : null}
      {value ? <AccessPreview option={value} person={person} /> : null}
    </FormSection>
  )
}

function AssignFooter({
  disabled,
  pending,
  onCancel,
  onConfirm,
}: {
  disabled: boolean
  pending: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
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
        disabled={disabled || pending}
        onClick={onConfirm}
      >
        {pending ? 'Asignando…' : 'Asignar'}
      </Button>
    </ButtonGrid>
  )
}

export function AssignToPersonDialog({
  personId,
  person,
  onClose,
}: {
  personId: string
  person: Personnel
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const [selected, setSelected] = useState<AvailableMediaOption | null>(null)
  const mutation = useMutation({
    mutationFn: () => assignMedia(selected?.id ?? '', personId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['media'] })
      await queryClient.invalidateQueries({ queryKey: ['personnel'] })
      toast.success('Medio asignado')
      onClose()
    },
  })
  return (
    <Modal
      open
      onClose={onClose}
      title="Asignar medio"
      footer={
        <AssignFooter
          disabled={!selected}
          pending={mutation.isPending}
          onCancel={onClose}
          onConfirm={() => mutation.mutate()}
        />
      }
    >
      <div className="flex flex-col gap-4">
        <MediaPicker value={selected} onChange={setSelected} person={person} />
        {mutation.error ? <ErrorAlert error={mutation.error} /> : null}
      </div>
    </Modal>
  )
}
