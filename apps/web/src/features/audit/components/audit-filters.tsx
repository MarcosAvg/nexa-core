import type { FilterChip } from '@/components/shared/filter-chips'
import { FilterToolbar } from '@/components/shared/filter-toolbar'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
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
  entityType: '',
  entityId: '',
  actorId: '',
  action: '',
  hasTicket: '',
  from: '',
  to: '',
  page: 1,
}

function withSelected(values: string[], selected: string): string[] {
  return selected && !values.includes(selected) ? [...values, selected] : values
}

function ModuleField({ query, options, onUpdate }: FieldsProps) {
  const types = withSelected(options?.entityTypes ?? [], query.entityType)
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="audit-entityType" className="text-sm font-medium">
        Módulo
      </label>
      <Select
        id="audit-entityType"
        value={query.entityType}
        onChange={(event) =>
          onUpdate({ entityType: event.target.value, page: 1 })
        }
      >
        <option value="">Todos los módulos</option>
        {types.map((type) => (
          <option key={type} value={type}>
            {auditEntityLabel(type)}
          </option>
        ))}
      </Select>
    </div>
  )
}

function ActionField({ query, options, onUpdate }: FieldsProps) {
  const actions = withSelected(options?.actions ?? [], query.action)
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="audit-action" className="text-sm font-medium">
        Acción
      </label>
      <Select
        id="audit-action"
        value={query.action}
        onChange={(event) => onUpdate({ action: event.target.value, page: 1 })}
      >
        <option value="">Todas las acciones</option>
        {actions.map((action) => (
          <option key={action} value={action}>
            {auditActionLabel(action)}
          </option>
        ))}
      </Select>
    </div>
  )
}

function ActorField({ query, options, onUpdate }: FieldsProps) {
  const actors = options?.actors ?? []
  const hasSelected = actors.some((actor) => actor.id === query.actorId)
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="audit-actorId" className="text-sm font-medium">
        Usuario
      </label>
      <Select
        id="audit-actorId"
        value={query.actorId}
        onChange={(event) => onUpdate({ actorId: event.target.value, page: 1 })}
      >
        <option value="">Todos los usuarios</option>
        {query.actorId && !hasSelected ? (
          <option value={query.actorId}>Usuario seleccionado</option>
        ) : null}
        {actors.map((actor) => (
          <option key={actor.id} value={actor.id}>
            {actor.fullName} · {actor.email}
          </option>
        ))}
      </Select>
    </div>
  )
}

function ReferenceField({ query, onUpdate }: FieldsProps) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="audit-hasTicket" className="text-sm font-medium">
        Referencia
      </label>
      <Select
        id="audit-hasTicket"
        value={query.hasTicket}
        onChange={(event) =>
          onUpdate({
            hasTicket: event.target.value as AuditSearch['hasTicket'],
            page: 1,
          })
        }
      >
        <option value="">Todas</option>
        <option value="true">Con tiquet</option>
        <option value="false">Sin tiquet</option>
      </Select>
    </div>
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
    <div className="flex flex-col gap-2">
      <label htmlFor={`audit-${id}`} className="text-sm font-medium">
        {label}
      </label>
      <Input
        id={`audit-${id}`}
        type="date"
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

function buildChips(
  query: AuditSearch,
  options: AuditOptions | undefined,
  onUpdate: FieldsProps['onUpdate'],
): FilterChip[] {
  const actor = options?.actors.find((item) => item.id === query.actorId)
  const chips: FilterChip[] = []
  const add = (
    key: string,
    active: boolean,
    label: string,
    patch: Partial<AuditSearch>,
  ) => {
    if (!active) return
    chips.push({
      key,
      label,
      onRemove: () => onUpdate({ ...patch, page: 1 }),
    })
  }
  add('q', Boolean(query.q), `“${query.q}”`, { q: '' })
  add(
    'entityType',
    Boolean(query.entityType),
    `Módulo: ${auditEntityLabel(query.entityType)}`,
    { entityType: '' },
  )
  add(
    'action',
    Boolean(query.action),
    `Acción: ${auditActionLabel(query.action)}`,
    { action: '' },
  )
  add(
    'actorId',
    Boolean(query.actorId),
    `Usuario: ${actor?.fullName ?? 'Seleccionado'}`,
    { actorId: '' },
  )
  add(
    'hasTicket',
    Boolean(query.hasTicket),
    `Referencia: ${query.hasTicket === 'true' ? 'Con tiquet' : 'Sin tiquet'}`,
    { hasTicket: '' },
  )
  add('from', Boolean(query.from), `Desde: ${query.from}`, { from: '' })
  add('to', Boolean(query.to), `Hasta: ${query.to}`, { to: '' })
  return chips
}

export const auditHasFilters = (query: AuditSearch): boolean =>
  Boolean(
    query.q ||
    query.entityType ||
    query.entityId ||
    query.actorId ||
    query.action ||
    query.hasTicket ||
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
      fieldsClassName="grid-cols-2 xl:grid-cols-3"
      chips={chips}
      onClear={() => props.onUpdate(emptyFilters)}
    />
  )
}
