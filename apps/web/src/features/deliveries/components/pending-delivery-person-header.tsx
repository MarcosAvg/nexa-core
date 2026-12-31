import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import type { PendingDeliveryPerson } from '../schemas'

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/)
  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
  return `${first}${last}`.toUpperCase()
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="font-medium [overflow-wrap:anywhere]">{value}</dd>
    </div>
  )
}

function PersonDetails({ person }: { person: PendingDeliveryPerson }) {
  return (
    <dl className="mt-3 grid gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2">
      <DetailItem
        label="Número de empleado"
        value={person.employeeNumber ?? 'Sin número'}
      />
      <DetailItem label="Unidad" value={person.unitName ?? '—'} />
      <DetailItem label="Área / equipo" value={person.areaTeam} />
      <DetailItem
        label="Ubicación"
        value={`${person.buildingName ?? '—'} · ${person.floorName ?? '—'}`}
      />
      <DetailItem label="Correo" value={person.email ?? '—'} />
      <DetailItem
        label="Horario"
        value={`${person.scheduleStartTime} – ${person.scheduleEndTime}`}
      />
    </dl>
  )
}

export function PendingDeliveryPersonHeader({
  person,
  onOpenPerson,
}: {
  person: PendingDeliveryPerson
  onOpenPerson?: (personId: string) => void
}) {
  const countLabel =
    person.pendingCount === 1
      ? '1 pendiente'
      : `${person.pendingCount} pendientes`
  return (
    <div className="border-b bg-muted/40 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
          >
            {initialsOf(person.personName)}
          </div>
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 className="text-base font-semibold tracking-tight">
              {person.personName}
            </h2>
            <p className="text-sm text-muted-foreground">{person.position}</p>
          </div>
        </div>
        <StatusBadge tone="info">{countLabel}</StatusBadge>
      </div>
      <PersonDetails person={person} />
      {onOpenPerson ? (
        <div className="mt-3 flex justify-end">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => onOpenPerson(person.personId)}
          >
            Ver persona
          </Button>
        </div>
      ) : null}
    </div>
  )
}
