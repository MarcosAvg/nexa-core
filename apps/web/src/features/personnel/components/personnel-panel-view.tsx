import {
  Building2,
  Clock,
  Lock,
  LockOpen,
  Pencil,
  RefreshCw,
  RotateCcw,
  UserX,
} from 'lucide-react'
import type { ReactNode } from 'react'

import { DetailPanel } from '@/components/shared/detail-panel'
import {
  DetailRow,
  InfoBlock,
  InfoCard,
  PanelSection,
  QuickAction,
  QuickActionGrid,
} from '@/components/shared/panel-kit'
import { SignedDocumentsPanel, type SignedDocument } from '@/features/documents'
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
  onReplace?: () => void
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
        icon={<Pencil aria-hidden="true" className="size-5" />}
        label="Editar"
        tone="neutral"
        onClick={actionProps.onEdit}
      />
      <QuickAction
        icon={<RefreshCw aria-hidden="true" className="size-5" />}
        label="Reponer"
        tone="info"
        disabled={pending || !actionProps.onReplace}
        onClick={() => actionProps.onReplace?.()}
      />
      {status === 'active' ? (
        <QuickAction
          icon={<Lock aria-hidden="true" className="size-5" />}
          label="Bloquear"
          tone="warning"
          disabled={pending}
          onClick={actionProps.onBlock}
        />
      ) : null}
      {status === 'blocked' ? (
        <QuickAction
          icon={<LockOpen aria-hidden="true" className="size-5" />}
          label="Desbloquear"
          tone="success"
          disabled={pending}
          onClick={actionProps.onUnblock}
        />
      ) : null}
      {status === 'terminated' ? (
        <QuickAction
          icon={<RotateCcw aria-hidden="true" className="size-5" />}
          label="Reactivar"
          tone="success"
          disabled={pending}
          onClick={actionProps.onReactivate}
        />
      ) : (
        <QuickAction
          icon={<UserX aria-hidden="true" className="size-5" />}
          label="Dar de baja"
          tone="destructive"
          disabled={pending}
          onClick={actionProps.onTerminate}
        />
      )}
    </QuickActionGrid>
  )
}

function GeneralRows({
  person,
  units,
}: {
  person: Personnel
  units: OrganizationalUnit[]
}) {
  const unit = units.find((item) => item.id === person.organizationalUnitId)
  return (
    <div className="flex flex-col divide-y">
      <DetailRow
        label="Nombres"
        value={person.firstName}
        copyValue={person.firstName}
      />
      <DetailRow
        label="Apellidos"
        value={person.lastName}
        copyValue={person.lastName}
      />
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
  )
}

function LocationBlock({
  person,
  nodes,
}: {
  person: Personnel
  nodes: LocationNode[]
}) {
  const building = nodes.find((node) => node.id === person.buildingId)
  const floor = nodes.find((node) => node.id === person.baseFloorId)
  return (
    <InfoBlock
      title="Ubicación"
      icon={<Building2 aria-hidden="true" className="size-3.5" />}
    >
      <p className="text-sm font-medium">
        {building?.name ?? '—'} · {floor?.name ?? '—'}
      </p>
    </InfoBlock>
  )
}

function ScheduleBlock({ person }: { person: Personnel }) {
  const days = person.scheduleDays
    .map((day) => dayLabels[day] ?? day)
    .join(', ')
  return (
    <InfoBlock
      title="Horario"
      icon={<Clock aria-hidden="true" className="size-3.5" />}
    >
      <p className="text-sm font-medium">
        {days}: {person.scheduleStartTime} - {person.scheduleEndTime}
      </p>
    </InfoBlock>
  )
}

export function PersonnelPanelView({
  person,
  mediaSection,
  documents,
  nodes,
  units,
  actionProps,
  onClose,
}: {
  person: Personnel
  mediaSection: ReactNode
  documents: SignedDocument[]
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
        <InfoCard title="Información general">
          <GeneralRows person={person} units={units} />
          <LocationBlock person={person} nodes={nodes} />
          <PersonAccessCard person={person} embedded />
          <ScheduleBlock person={person} />
          <InfoBlock title="Estado">
            <PersonnelBadges person={person} />
          </InfoBlock>
        </InfoCard>
        <PanelSection title="Acciones rápidas" framed={false}>
          <PanelQuickActions actionProps={actionProps} />
        </PanelSection>
        {mediaSection}
        <SignedDocumentsPanel
          title="Historial de responsivas"
          documents={documents}
          emptyText="No hay responsivas firmadas registradas."
        />
      </div>
    </DetailPanel>
  )
}
