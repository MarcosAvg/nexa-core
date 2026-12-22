import { Lock, LockOpen, Pencil, RotateCcw, UserX } from 'lucide-react'
import type { ReactNode } from 'react'

import { DetailPanel } from '@/components/shared/detail-panel'
import {
  DetailRow,
  PanelSection,
  QuickAction,
  QuickActionGrid,
} from '@/components/shared/panel-kit'
import type { LocationNode, OrganizationalUnit } from '@/features/structure'
import { dayLabels } from '../domain/labels'
import type { Personnel } from '../schemas'
import { PersonAccessCard } from './person-access-card'
import { PersonnelBadges } from './personnel-badges'

export type PersonnelPanelActionProps = {
  person: Personnel
  pending: boolean
  onEdit: () => void
  onBlock: () => void
  onUnblock: () => void
  onTerminate: () => void
  onReactivate: () => void
}

function PanelQuickActions({
  actionProps,
}: {
  actionProps: PersonnelPanelActionProps
}) {
  const { person, pending } = actionProps
  const status = person.administrativeStatus
  return (
    <QuickActionGrid>
      <QuickAction
        icon={<Pencil aria-hidden="true" className="size-4" />}
        label="Editar"
        onClick={actionProps.onEdit}
      />
      {status === 'active' ? (
        <QuickAction
          icon={<Lock aria-hidden="true" className="size-4" />}
          label="Bloquear"
          disabled={pending}
          onClick={actionProps.onBlock}
        />
      ) : null}
      {status === 'blocked' ? (
        <QuickAction
          icon={<LockOpen aria-hidden="true" className="size-4" />}
          label="Desbloquear"
          disabled={pending}
          onClick={actionProps.onUnblock}
        />
      ) : null}
      {status === 'terminated' ? (
        <QuickAction
          icon={<RotateCcw aria-hidden="true" className="size-4" />}
          label="Reactivar"
          disabled={pending}
          onClick={actionProps.onReactivate}
        />
      ) : (
        <QuickAction
          icon={<UserX aria-hidden="true" className="size-4" />}
          label="Dar de baja"
          destructive
          disabled={pending}
          onClick={actionProps.onTerminate}
        />
      )}
    </QuickActionGrid>
  )
}

function GeneralInfo({
  person,
  units,
}: {
  person: Personnel
  units: OrganizationalUnit[]
}) {
  const unit = units.find((item) => item.id === person.organizationalUnitId)
  return (
    <PanelSection title="Información general">
      <div className="flex flex-col divide-y">
        <DetailRow
          label="No. Empleado"
          value={person.employeeNumber ?? '—'}
          copyValue={person.employeeNumber ?? undefined}
        />
        <DetailRow
          label="Unidad"
          value={unit?.name ?? '—'}
          copyValue={unit?.name}
        />
        <DetailRow
          label="Área / Equipo"
          value={person.areaTeam}
          copyValue={person.areaTeam}
        />
        <DetailRow
          label="Puesto / Función"
          value={person.position}
          copyValue={person.position}
        />
        <DetailRow
          label="Cuenta vinculada"
          value={person.userId ? 'Sí' : 'Sin cuenta'}
        />
      </div>
    </PanelSection>
  )
}

function LocationAndSchedule({
  person,
  nodes,
}: {
  person: Personnel
  nodes: LocationNode[]
}) {
  const building = nodes.find((node) => node.id === person.buildingId)
  const floor = nodes.find((node) => node.id === person.baseFloorId)
  const days = person.scheduleDays
    .map((day) => dayLabels[day] ?? day)
    .join(', ')
  return (
    <>
      <PanelSection title="Ubicación">
        <div className="flex flex-col divide-y">
          <DetailRow label="Edificio" value={building?.name ?? '—'} />
          <DetailRow label="Piso base" value={floor?.name ?? '—'} />
        </div>
      </PanelSection>
      <PanelSection title="Horario">
        <div className="flex flex-col divide-y">
          <DetailRow label="Días" value={days} />
          <DetailRow
            label="Horario"
            value={`${person.scheduleStartTime} a ${person.scheduleEndTime}`}
          />
        </div>
      </PanelSection>
    </>
  )
}

export function PersonnelPanelView({
  person,
  mediaSection,
  nodes,
  units,
  actionProps,
  onClose,
}: {
  person: Personnel
  mediaSection: ReactNode
  nodes: LocationNode[]
  units: OrganizationalUnit[]
  actionProps: PersonnelPanelActionProps
  onClose: () => void
}) {
  return (
    <DetailPanel
      open
      title="Detalles de la persona"
      subtitle={`${person.firstName} ${person.lastName}`}
      onClose={onClose}
    >
      <div className="flex flex-col gap-6">
        <PanelSection title="Resumen">
          <div className="flex flex-col gap-4">
            <PersonnelBadges person={person} />
            <PanelQuickActions actionProps={actionProps} />
          </div>
        </PanelSection>
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
          <div className="flex flex-col gap-6">
            <PersonAccessCard person={person} embedded />
            {mediaSection}
          </div>
          <div className="flex flex-col gap-6">
            <GeneralInfo person={person} units={units} />
            <LocationAndSchedule person={person} nodes={nodes} />
          </div>
        </div>
      </div>
    </DetailPanel>
  )
}
