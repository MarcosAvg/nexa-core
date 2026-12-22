import { Input } from '@/components/ui/input'
import type { AuditSearch } from '../schemas'

type FilterKey = Exclude<keyof AuditSearch, 'page'>

const FILTERS: Array<{ key: FilterKey; label: string; type?: string }> = [
  { key: 'entityType', label: 'Tipo de entidad' },
  { key: 'entityId', label: 'ID de entidad' },
  { key: 'actorId', label: 'ID de actor' },
  { key: 'from', label: 'Desde', type: 'date' },
  { key: 'to', label: 'Hasta', type: 'date' },
]

export function AuditFilters({
  query,
  onUpdate,
}: {
  query: AuditSearch
  onUpdate: (patch: Partial<AuditSearch>) => void
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {FILTERS.map((filter) => (
        <div key={filter.key} className="flex flex-col gap-2">
          <label
            htmlFor={`audit-${filter.key}`}
            className="text-sm font-medium"
          >
            {filter.label}
          </label>
          <Input
            id={`audit-${filter.key}`}
            type={filter.type ?? 'text'}
            value={query[filter.key]}
            onChange={(event) =>
              onUpdate({ [filter.key]: event.target.value, page: 1 })
            }
          />
        </div>
      ))}
    </div>
  )
}
