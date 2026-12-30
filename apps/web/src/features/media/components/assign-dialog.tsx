import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { ButtonGrid } from '@/components/shared/button-grid'
import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import { ModalFooter } from '@/components/shared/modal-footer'
import { useConfirmAction } from '@/components/shared/use-confirm-action'
import { PaginationControls } from '@/components/shared/pagination-controls'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { fetchPersonnel, personnelSearchSchema } from '@/features/personnel'
import {
  fetchLocationNodes,
  fetchOrganizationalUnits,
} from '@/features/structure'
import { structureKeys } from '@/lib/query-keys'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import { assignMedia } from '../api/media-api'

type PersonOption = {
  id: string
  name: string
  meta: string
}

type RawPerson = {
  id: string
  firstName: string
  lastName: string
  employeeNumber: string | null
  organizationalUnitId: string
  buildingId: string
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
    <div className="flex max-h-64 flex-col gap-1.5 overflow-y-auto pr-1">
      {items.map((person) => (
        <Button
          key={person.id}
          type="button"
          variant="outline"
          aria-pressed={value === person.id}
          className="h-auto min-h-12 w-full flex-col items-start justify-center gap-0.5 rounded-lg px-3 py-2 text-left whitespace-normal aria-pressed:border-primary aria-pressed:bg-primary/5"
          onClick={() => onChange(person)}
        >
          <span className="text-sm font-semibold">{person.name}</span>
          {person.meta ? (
            <span className="text-xs font-normal text-muted-foreground">
              {person.meta}
            </span>
          ) : null}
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
    items: data.items.map((person): RawPerson => ({
      id: person.id,
      firstName: person.firstName,
      lastName: person.lastName,
      employeeNumber: person.employeeNumber,
      organizationalUnitId: person.organizationalUnitId,
      buildingId: person.buildingId,
    })),
    total: data.total,
    page: data.page,
    pageSize: data.pageSize,
  }
}

function personOptions(
  people: RawPerson[],
  units: Array<{ id: string; name: string }>,
  nodes: Array<{ id: string; name: string }>,
): PersonOption[] {
  const unitNames = new Map(units.map((unit) => [unit.id, unit.name]))
  const nodeNames = new Map(nodes.map((node) => [node.id, node.name]))
  return people.map((person) => ({
    id: person.id,
    name: `${person.firstName} ${person.lastName}`,
    meta: [
      person.employeeNumber,
      unitNames.get(person.organizationalUnitId),
      nodeNames.get(person.buildingId),
    ]
      .filter(Boolean)
      .join(' · '),
  }))
}

function SelectedPerson({ person }: { person: PersonOption | null }) {
  if (!person) return null
  return (
    <p className="rounded-lg border bg-muted/40 p-2.5 text-xs">
      Seleccionada: <strong>{person.name}</strong>
    </p>
  )
}

function PersonSearchInput({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="relative">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        aria-label="Buscar persona activa"
        placeholder="Buscar nombre, apellido o empleado…"
        value={value}
        className="pl-9"
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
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
  const units = useQuery({
    queryKey: structureKeys.organizationalUnits,
    queryFn: fetchOrganizationalUnits,
  })
  const nodes = useQuery({
    queryKey: structureKeys.locationNodes,
    queryFn: fetchLocationNodes,
  })
  const data = query.data
  const items = personOptions(
    data?.items ?? [],
    units.data ?? [],
    nodes.data ?? [],
  )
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
        items={items}
        isLoading={query.isFetching}
        error={query.error}
        value={value?.id ?? ''}
        onChange={onChange}
      />
      <SelectedPerson person={value} />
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
    <ModalFooter>
      <ButtonGrid columns={2} className="w-full lg:justify-end">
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
    </ModalFooter>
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
  const confirm = useConfirmAction()
  const mutation = useMutation({
    mutationFn: () => assignMedia(mediaId, selected?.id ?? ''),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['media'] })
      await queryClient.invalidateQueries({ queryKey: ['personnel'] })
      toast.success('Medio asignado')
      onClose()
    },
  })
  const assign = () => {
    if (!selected) return
    confirm.ask({
      title: 'Asignar medio',
      message: `Se asignará el medio a ${selected.name}.`,
      confirmLabel: 'Asignar',
      tone: 'default',
      onConfirm: () => mutation.mutate(),
    })
  }
  return (
    <>
      <Modal open={open} onClose={onClose} title="Asignar medio">
        <div className="flex flex-col gap-4">
          <PersonPicker
            enabled={open}
            value={selected}
            onChange={setSelected}
          />
          {mutation.error ? <ErrorAlert error={mutation.error} /> : null}
          <AssignFooter
            disabled={!selected}
            pending={mutation.isPending}
            onCancel={onClose}
            onConfirm={assign}
          />
        </div>
      </Modal>
      {confirm.dialog}
    </>
  )
}
