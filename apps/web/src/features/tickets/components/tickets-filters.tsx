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
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <FilterSelect
        label="Estado del tiquete"
        value={query.status}
        options={statusOptions}
        onChange={(value) => onUpdate({ status: value, page: 1 })}
      />
      <FilterSelect
        label="Tipo de tiquete"
        value={query.type}
        options={typeOptions}
        onChange={(value) => onUpdate({ type: value, page: 1 })}
      />
    </div>
  )
}
