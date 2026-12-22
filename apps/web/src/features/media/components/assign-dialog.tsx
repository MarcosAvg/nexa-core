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
import { fetchPersonnel, personnelSearchSchema } from '@/features/personnel'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import { assignMedia } from '../api/media-api'

type PersonOption = {
  id: string
  label: string
}

function PersonOptionsList({
  items,
  isLoading,
  error,
  value,
  onChange,
}: {
  items: PersonOption[]
  isLoading: boolean
  error: unknown
  value: string
  onChange: (person: PersonOption) => void
}) {
  if (error) return <ErrorAlert error={error} />
  if (isLoading && items.length === 0) {
    return <p className="text-sm text-muted-foreground">Buscando personas…</p>
  }
  if (items.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No hay personas activas con esa búsqueda.
      </p>
    )
  }
  return (
    <div className="flex max-h-64 flex-col gap-2 overflow-y-auto pr-1">
      {items.map((person) => (
        <Button
          key={person.id}
          type="button"
          variant={value === person.id ? 'default' : 'outline'}
          aria-pressed={value === person.id}
          className="min-h-11 justify-start"
          onClick={() => onChange(person)}
        >
          {person.label}
        </Button>
      ))}
    </div>
  )
}

async function fetchActivePersonPage(search: string, page: number) {
  const data = await fetchPersonnel(
    personnelSearchSchema.parse({
      page,
      search,
      administrativeStatus: 'active',
    }),
  )
  return {
    items: data.items.map((person) => ({
      id: person.id,
      label: `${person.firstName} ${person.lastName}${
        person.employeeNumber ? ` · ${person.employeeNumber}` : ''
      }`,
    })),
    total: data.total,
    page: data.page,
    pageSize: data.pageSize,
  }
}

function PersonSearchInput({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  return (
    <Input
      type="search"
      aria-label="Buscar persona activa"
      placeholder="Buscar nombre, apellido o empleado…"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}

function PersonPicker({
  enabled,
  value,
  onChange,
}: {
  enabled: boolean
  value: PersonOption | null
  onChange: (person: PersonOption) => void
}) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const debouncedSearch = useDebouncedValue(search, 300)
  const query = useQuery({
    queryKey: ['personnel', 'active-page', debouncedSearch, page],
    queryFn: () => fetchActivePersonPage(debouncedSearch, page),
    enabled,
  })
  const data = query.data
  return (
    <FormSection title="Persona">
      <PersonSearchInput
        value={search}
        onChange={(value) => {
          setSearch(value)
          setPage(1)
        }}
      />
      <PersonOptionsList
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

export function AssignDialog({
  open,
  mediaId,
  onClose,
}: {
  open: boolean
  mediaId: string
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const [selected, setSelected] = useState<PersonOption | null>(null)
  const mutation = useMutation({
    mutationFn: () => assignMedia(mediaId, selected?.id ?? ''),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['media'] })
      await queryClient.invalidateQueries({ queryKey: ['personnel'] })
      toast.success('Medio asignado')
      onClose()
    },
  })
  return (
    <Modal
      open={open}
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
        <PersonPicker enabled={open} value={selected} onChange={setSelected} />
        {mutation.error ? <ErrorAlert error={mutation.error} /> : null}
      </div>
    </Modal>
  )
}
