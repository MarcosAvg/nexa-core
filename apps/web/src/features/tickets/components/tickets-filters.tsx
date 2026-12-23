import { FilterChips, type FilterChip } from '@/components/shared/filter-chips'
import { Select } from '@/components/ui/select'
import { ticketStatusLabels, ticketTypeLabels } from '../domain/labels'
import { TICKET_STATUSES, TICKET_TYPES } from '../domain/ticket-rules'
import type { TicketSearch } from '../schemas'

type Option<T extends string> = { value: T; label: string }

function FilterSelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: Array<Option<T>>
  onChange: (value: T) => void
}) {
  return (
    <Select
      aria-label={label}
      value={value}
      onChange={(event) => {
        const next = options.find(
          (option) => option.value === event.target.value,
        )
        if (next) onChange(next.value)
      }}
    >
      {options.map((option) => (
        <option key={option.value || 'all'} value={option.value}>
          {option.label}
        </option>
      ))}
    </Select>
  )
}

export const emptyTicketFilters: Partial<TicketSearch> = {
  status: '',
  type: '',
  attending: '',
  page: 1,
}

function ticketChips(
  query: TicketSearch,
  onUpdate: (patch: Partial<TicketSearch>) => void,
): FilterChip[] {
  const chips: FilterChip[] = []
  if (query.status) {
    chips.push({
      key: 'status',
      label: ticketStatusLabels[query.status] ?? query.status,
      onRemove: () => onUpdate({ status: '', page: 1 }),
    })
  }
  if (query.type) {
    chips.push({
      key: 'type',
      label: ticketTypeLabels[query.type] ?? query.type,
      onRemove: () => onUpdate({ type: '', page: 1 }),
    })
  }
  if (query.attending) {
    chips.push({
      key: 'attending',
      label: 'En atención por mí',
      onRemove: () => onUpdate({ attending: '', page: 1 }),
    })
  }
  return chips
}

export function TicketsFilters({
  query,
  onUpdate,
}: {
  query: TicketSearch
  onUpdate: (patch: Partial<TicketSearch>) => void
}) {
  const statusOptions: Array<Option<TicketSearch['status']>> = [
    { value: '', label: 'Todos los estados' },
    ...TICKET_STATUSES.map((status) => ({
      value: status,
      label: ticketStatusLabels[status] ?? status,
    })),
  ]
  const typeOptions: Array<Option<TicketSearch['type']>> = [
    { value: '', label: 'Todos los tipos' },
    ...TICKET_TYPES.map((type) => ({
      value: type,
      label: ticketTypeLabels[type] ?? type,
    })),
  ]
  const attentionOptions: Array<Option<TicketSearch['attending']>> = [
    { value: '', label: 'Cualquier responsable' },
    { value: 'me', label: 'En atención por mí' },
  ]
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <FilterSelect
          label="Estado del tiquet"
          value={query.status}
          options={statusOptions}
          onChange={(value) => onUpdate({ status: value, page: 1 })}
        />
        <FilterSelect
          label="Tipo de tiquet"
          value={query.type}
          options={typeOptions}
          onChange={(value) => onUpdate({ type: value, page: 1 })}
        />
        <FilterSelect
          label="Responsable"
          value={query.attending}
          options={attentionOptions}
          onChange={(value) => onUpdate({ attending: value, page: 1 })}
        />
      </div>
      <FilterChips
        items={ticketChips(query, onUpdate)}
        removeLabel="Quitar filtro"
        clearLabel="Limpiar filtros"
        onClear={() => onUpdate(emptyTicketFilters)}
      />
    </div>
  )
}
