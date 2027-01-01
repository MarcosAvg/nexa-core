import type { FilterChip } from '@/components/shared/filter-chips'
import { FilterToolbar } from '@/components/shared/filter-toolbar'
import {
  MultiSelectFilter,
  type MultiSelectOption,
} from '@/components/shared/multi-select-filter'
import { Input } from '@/components/ui/input'
import { auditActionLabel } from '../domain/labels'
import { auditEntityLabel } from '../domain/presentation'
import type { AuditOptions, AuditSearch } from '../schemas'

type FieldsProps = {
  query: AuditSearch
  options: AuditOptions | undefined
  onUpdate: (patch: Partial<AuditSearch>) => void
}

const emptyFilters: Partial<AuditSearch> = {
  q: '',
  entityType: [],
  entityId: '',
  actorId: [],
  action: [],
  hasTicket: [],
  from: '',
  to: '',
  page: 1,
}

function withSelected(
  options: MultiSelectOption[],
  selected: string[],
  fallbackLabel: (value: string) => string,
): MultiSelectOption[] {
  const present = new Set(options.map((option) => option.value))
  return [
    ...options,
    ...selected
      .filter((value) => !present.has(value))
      .map((value) => ({ value, label: fallbackLabel(value) })),
  ]
}

function ModuleField({ query, options, onUpdate }: FieldsProps) {
  const types = withSelected(
    (options?.entityTypes ?? []).map((type) => ({
      value: type,
      label: auditEntityLabel(type),
    })),
    query.entityType,
    auditEntityLabel,
  )
  return (
    <MultiSelectFilter
      label="Módulo"
      placeholder="Módulo"
      values={query.entityType}
      options={types}
      onChange={(entityType) => onUpdate({ entityType, page: 1 })}
    />
  )
}

function ActionField({ query, options, onUpdate }: FieldsProps) {
  const actions = withSelected(
    (options?.actions ?? []).map((action) => ({
      value: action,
      label: auditActionLabel(action),
    })),
    query.action,
    auditActionLabel,
  )
  return (
    <MultiSelectFilter
      label="Acción"
      placeholder="Acción"
      values={query.action}
      options={actions}
      onChange={(action) => onUpdate({ action, page: 1 })}
    />
  )
}

function ActorField({ query, options, onUpdate }: FieldsProps) {
  const actors = withSelected(
    (options?.actors ?? []).map((actor) => ({
      value: actor.id,
      label: `${actor.fullName} · ${actor.email}`,
    })),
    query.actorId,
    () => 'Usuario',
  )
  return (
    <MultiSelectFilter
      label="Usuario"
      placeholder="Usuario"
      values={query.actorId}
      options={actors}
      onChange={(actorId) => onUpdate({ actorId, page: 1 })}
    />
  )
}

type TicketReference = 'true' | 'false'

const referenceOptions: MultiSelectOption<TicketReference>[] = [
  { value: 'true', label: 'Con tiquet' },
  { value: 'false', label: 'Sin tiquet' },
]

function ReferenceField({ query, onUpdate }: FieldsProps) {
  return (
    <MultiSelectFilter<TicketReference>
      label="Referencia"
      placeholder="Referencia"
      values={query.hasTicket}
      options={referenceOptions}
      onChange={(hasTicket) => onUpdate({ hasTicket, page: 1 })}
    />
  )
}

function DateField({
  id,
  label,
  value,
  onUpdate,
}: {
  id: 'from' | 'to'
  label: string
  value: string
  onUpdate: (patch: Partial<AuditSearch>) => void
}) {
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <label htmlFor={`audit-${id}`}>{label}</label>
      <Input
        id={`audit-${id}`}
        type="date"
        className="min-h-11"
        value={value}
        onChange={(event) => onUpdate({ [id]: event.target.value, page: 1 })}
      />
    </div>
  )
}

function AuditSearchInput({
  query,
  onUpdate,
}: Pick<FieldsProps, 'query' | 'onUpdate'>) {
  return (
    <Input
      type="search"
      aria-label="Buscar auditoría"
      placeholder="Buscar usuario, persona o folio…"
      value={query.q}
      className="w-full"
      onChange={(event) => onUpdate({ q: event.target.value, page: 1 })}
    />
  )
}

function multiValueChips<T extends string>(
  key: string,
  values: T[],
  labelFor: (value: string) => string,
  update: (next: T[]) => void,
): FilterChip[] {
  return values.map((value) => ({
    key: `${key}:${value}`,
    label: labelFor(value),
    onRemove: () => update(values.filter((item) => item !== value)),
  }))
}

function buildChips(
  query: AuditSearch,
  options: AuditOptions | undefined,
  onUpdate: FieldsProps['onUpdate'],
): FilterChip[] {
  const actorMap = new Map(
    (options?.actors ?? []).map((actor) => [actor.id, actor.fullName]),
  )
  const chips: FilterChip[] = []
  if (query.q) {
    chips.push({
      key: 'q',
      label: `“${query.q}”`,
      onRemove: () => onUpdate({ q: '', page: 1 }),
    })
  }
  chips.push(
    ...multiValueChips(
      'entityType',
      query.entityType,
      auditEntityLabel,
      (entityType) => onUpdate({ entityType, page: 1 }),
    ),
    ...multiValueChips('action', query.action, auditActionLabel, (action) =>
      onUpdate({ action, page: 1 }),
    ),
    ...multiValueChips(
      'actorId',
      query.actorId,
      (value) => actorMap.get(value) ?? 'Usuario',
      (actorId) => onUpdate({ actorId, page: 1 }),
    ),
    ...multiValueChips(
      'hasTicket',
      query.hasTicket,
      (value) => (value === 'true' ? 'Con tiquet' : 'Sin tiquet'),
      (hasTicket) => onUpdate({ hasTicket, page: 1 }),
    ),
  )
  if (query.from) {
    chips.push({
      key: 'from',
      label: `Desde: ${query.from}`,
      onRemove: () => onUpdate({ from: '', page: 1 }),
    })
  }
  if (query.to) {
    chips.push({
      key: 'to',
      label: `Hasta: ${query.to}`,
      onRemove: () => onUpdate({ to: '', page: 1 }),
    })
  }
  return chips
}

export const auditHasFilters = (query: AuditSearch): boolean =>
  Boolean(
    query.q ||
    query.entityId ||
    query.entityType.length ||
    query.actorId.length ||
    query.action.length ||
    query.hasTicket.length ||
    query.from ||
    query.to,
  )

export { emptyFilters as emptyAuditFilters }

export function AuditFilters(props: FieldsProps) {
  const chips = buildChips(props.query, props.options, props.onUpdate)
  return (
    <FilterToolbar
      title="Filtros de auditoría"
      search={
        <AuditSearchInput query={props.query} onUpdate={props.onUpdate} />
      }
      fields={
        <>
          <ModuleField {...props} />
          <ActionField {...props} />
          <ActorField {...props} />
          <ReferenceField {...props} />
          <DateField
            id="from"
            label="Desde"
            value={props.query.from}
            onUpdate={props.onUpdate}
          />
          <DateField
            id="to"
            label="Hasta"
            value={props.query.to}
            onUpdate={props.onUpdate}
          />
        </>
      }
      fieldsClassName="grid-cols-3 xl:grid-cols-6"
      chips={chips}
      onClear={() => props.onUpdate(emptyFilters)}
    />
  )
}
