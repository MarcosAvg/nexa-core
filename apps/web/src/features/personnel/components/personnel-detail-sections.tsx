import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'

import { PageHeader } from '@/components/shared/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import type { LocationNode, OrganizationalUnit } from '@/features/structure'
import {
  accessSituationLabels,
  administrativeStatusLabels,
  dayLabels,
  mediaStatusLabels,
} from '../domain/labels'
import {
  personnelSearchSchema,
  type PersonMedia,
  type Personnel,
} from '../schemas'

const emptySearch = personnelSearchSchema.parse({})

type ActionProps = {
  person: Personnel
  pending: boolean
  onEdit: () => void
  onBlock: () => void
  onUnblock: () => void
  onTerminate: () => void
  onReactivate: () => void
}

function DetailActions({
  person,
  pending,
  onEdit,
  onBlock,
  onUnblock,
  onTerminate,
  onReactivate,
}: ActionProps) {
  const status = person.administrativeStatus
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" onClick={onEdit}>
        Editar
      </Button>
      {status === 'active' ? (
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={onBlock}
        >
          Bloquear
        </Button>
      ) : null}
      {status === 'blocked' ? (
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={onUnblock}
        >
          Desbloquear
        </Button>
      ) : null}
      {status === 'terminated' ? (
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={onReactivate}
        >
          Reactivar
        </Button>
      ) : null}
      {status !== 'terminated' ? (
        <Button
          type="button"
          variant="destructive"
          disabled={pending}
          onClick={onTerminate}
        >
          Dar de baja
        </Button>
      ) : null}
    </div>
  )
}

export function DetailHeader(props: ActionProps) {
  const { person } = props
  return (
    <div className="flex flex-col gap-3">
      <Link
        to="/personal"
        search={emptySearch}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Volver a personal
      </Link>
      <PageHeader
        title={`${person.firstName} ${person.lastName}`}
        description={`${administrativeStatusLabels[person.administrativeStatus] ?? person.administrativeStatus} · ${accessSituationLabels[person.accessSituation] ?? person.accessSituation}`}
        actions={<DetailActions {...props} />}
      />
    </div>
  )
}

export function DetailDataCard({
  person,
  units,
  nodes,
}: {
  person: Personnel
  units: OrganizationalUnit[]
  nodes: LocationNode[]
}) {
  const unit = units.find((item) => item.id === person.organizationalUnitId)
  const building = nodes.find((item) => item.id === person.buildingNodeId)
  const floor = nodes.find((item) => item.id === person.baseFloorNodeId)
  return (
    <Card>
      <CardHeader>
        <CardTitle>Datos del personal</CardTitle>
        <CardDescription>
          Adscripción, ubicación y cuenta vinculada.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-1 text-sm sm:grid-cols-2">
        <p>Número de empleado: {person.employeeNumber ?? '—'}</p>
        <p>Unidad: {unit?.name ?? '—'}</p>
        <p>Área o equipo: {person.areaTeam}</p>
        <p>Puesto: {person.position}</p>
        <p>Edificio: {building?.name ?? '—'}</p>
        <p>Piso base: {floor?.name ?? '—'}</p>
        <p className="sm:col-span-2">
          Cuenta vinculada: {person.userId ? 'Sí' : 'Sin cuenta'}
        </p>
      </CardContent>
    </Card>
  )
}

export function DetailScheduleCard({ person }: { person: Personnel }) {
  const days = person.scheduleDays
    .map((day) => dayLabels[day] ?? day)
    .join(', ')
  return (
    <Card>
      <CardHeader>
        <CardTitle>Horario y acceso</CardTitle>
        <CardDescription>
          Dimensiones independientes del estado administrativo.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm">
        <p>
          Horario: {days} · {person.scheduleStartTime} a{' '}
          {person.scheduleEndTime}
        </p>
        <div className="flex flex-wrap gap-2">
          <Badge
            variant={
              person.administrativeStatus === 'active' ? 'default' : 'outline'
            }
          >
            {administrativeStatusLabels[person.administrativeStatus] ??
              person.administrativeStatus}
          </Badge>
          <Badge variant="secondary">
            Acceso:{' '}
            {accessSituationLabels[person.accessSituation] ??
              person.accessSituation}
          </Badge>
          {person.inProcess ? (
            <Badge variant="outline">En proceso</Badge>
          ) : null}
        </div>
      </CardContent>
    </Card>
  )
}

export function DetailMediaCard({ media }: { media: PersonMedia[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Medios activos</CardTitle>
        <CardDescription>
          Medios actualmente asignados a la persona.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm">
        {media.length === 0 ? (
          <p className="text-muted-foreground">Sin medios asignados.</p>
        ) : (
          media.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2"
            >
              <div>
                <p className="font-medium">
                  {item.identifier ?? 'Sin folio'} · {item.mediaTypeName}
                </p>
                <p className="text-xs text-muted-foreground">
                  {item.permissionNodeIds.length} permisos de acceso
                </p>
              </div>
              <Badge
                variant={item.status === 'delivered' ? 'default' : 'outline'}
              >
                {mediaStatusLabels[item.status] ?? item.status}
              </Badge>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  )
}
