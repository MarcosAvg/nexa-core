import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  TriangleAlert,
  User,
} from 'lucide-react'

import { useDuplicatePeople, type Personnel } from '@/features/personnel'
import type { LocationNode, OrganizationalUnit } from '@/features/structure'
import { useDetailPanel } from '@/lib/detail-panel'

function personContext(
  person: Personnel,
  units: OrganizationalUnit[],
  nodes: LocationNode[],
) {
  const unit = units.find(
    (item) => item.id === person.organizationalUnitId,
  )?.name
  const building = nodes.find((item) => item.id === person.buildingId)?.name
  return [person.employeeNumber, unit, building].filter(Boolean).join(' · ')
}

function mediaTypesFor(person: Personnel): string[] {
  return [...new Set(person.media.map((item) => item.mediaTypeName))]
}

function CandidateCard({
  person,
  units,
  nodes,
}: {
  person: Personnel
  units: OrganizationalUnit[]
  nodes: LocationNode[]
}) {
  const { openPerson } = useDetailPanel()
  const context = personContext(person, units, nodes)
  const mediaTypes = mediaTypesFor(person)
  return (
    <button
      type="button"
      className="group flex w-full items-center justify-between gap-3 rounded-lg border border-warning/30 bg-card p-2.5 text-left transition-colors hover:border-warning/60 hover:bg-warning-soft-hover"
      onClick={() => openPerson(person.id)}
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <User aria-hidden="true" className="size-4" />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-semibold">
            {person.firstName} {person.lastName}
          </span>
          {context ? (
            <span className="truncate text-xs text-muted-foreground">
              {context}
            </span>
          ) : null}
          {mediaTypes.length > 0 ? (
            <span className="mt-1 flex flex-wrap gap-1">
              {mediaTypes.map((name) => (
                <span
                  key={name}
                  className="rounded border bg-muted/60 px-1.5 py-0.5 text-[10px] font-medium"
                >
                  {name}
                </span>
              ))}
            </span>
          ) : null}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-warning-foreground">
        Ver persona
        <ArrowRight
          aria-hidden="true"
          className="size-3.5 transition-transform group-hover:translate-x-0.5"
        />
      </span>
    </button>
  )
}

function SearchingState({ fullName }: { fullName: string }) {
  return (
    <div
      role="status"
      className="flex items-center gap-2 rounded-lg border border-border bg-card p-3 text-xs text-muted-foreground shadow-xs"
    >
      <Loader2 aria-hidden="true" className="size-4 shrink-0 animate-spin" />
      Validando si <strong className="font-semibold">{fullName}</strong> ya
      existe…
    </div>
  )
}

function DuplicatesFound({
  duplicates,
  units,
  nodes,
}: {
  duplicates: Personnel[]
  units: OrganizationalUnit[]
  nodes: LocationNode[]
}) {
  return (
    <div
      role="status"
      className="flex flex-col gap-3 rounded-lg border border-warning/30 bg-warning-soft p-3 text-xs text-warning-foreground"
    >
      <div className="flex items-start gap-2">
        <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <div className="flex flex-col gap-0.5">
          <p className="font-semibold">Posible registro duplicado</p>
          <p className="opacity-80">
            Se encontraron {duplicates.length} persona(s) con nombres similares.
            Revisa que no sea la misma persona antes de crear el registro.
          </p>
        </div>
      </div>
      <div className="flex max-h-64 flex-col gap-1.5 overflow-y-auto pr-1">
        {duplicates.map((person) => (
          <CandidateCard
            key={person.id}
            person={person}
            units={units}
            nodes={nodes}
          />
        ))}
      </div>
    </div>
  )
}

function NoDuplicates() {
  return (
    <p
      role="status"
      className="flex items-center gap-2 rounded-lg border border-success/30 bg-success-soft p-3 text-xs text-success"
    >
      <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
      Sin coincidencias con personas existentes.
    </p>
  )
}

function TicketCreationDuplicates({
  firstName,
  lastName,
  duplicates,
  isChecking,
  canCheck,
  checked,
  units,
  nodes,
}: {
  firstName: string
  lastName: string
  duplicates: Personnel[]
  isChecking: boolean
  canCheck: boolean
  checked: boolean
  units: OrganizationalUnit[]
  nodes: LocationNode[]
}) {
  if (!canCheck) return null
  const fullName = `${firstName} ${lastName}`.trim()
  if (isChecking) return <SearchingState fullName={fullName} />
  if (duplicates.length > 0) {
    return (
      <DuplicatesFound duplicates={duplicates} units={units} nodes={nodes} />
    )
  }
  return checked ? <NoDuplicates /> : null
}

export function TicketCreationDuplicateReview({
  firstName,
  lastName,
  units,
  nodes,
  label,
}: {
  firstName: string
  lastName: string
  units: OrganizationalUnit[]
  nodes: LocationNode[]
  label?: string
}) {
  const state = useDuplicatePeople(firstName, lastName)
  if (!state.canCheck) return null
  const content = (
    <TicketCreationDuplicates
      firstName={firstName}
      lastName={lastName}
      duplicates={state.duplicates}
      isChecking={state.isChecking}
      canCheck={state.canCheck}
      checked={state.checked}
      units={units}
      nodes={nodes}
    />
  )
  if (!label) return content
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      {content}
    </div>
  )
}
