import {
  Building2,
  Clock,
  Lock,
  LockOpen,
  Pencil,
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
import { PersonPassSection } from '@/features/provisional-access'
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

function hasQuickActions(
  person: PersonnelPanelActionProps['person'],
  canManage: boolean,
  canRequest: boolean,
): boolean {
  return (
    canManage || (canRequest && person.administrativeStatus !== 'terminated')
  )
}

function canRequestChange(canManage: boolean, canRequest: boolean) {
  return canManage || canRequest
}

function RequestChangeActions({
  actionProps,
  canManage,
  canRequest,
}: {
  actionProps: PersonnelPanelActionProps
  canManage: boolean
  canRequest: boolean
}) {
  const { person, pending } = actionProps
  if (!canRequestChange(canManage, canRequest)) return null
  const status = person.administrativeStatus
  return (
    <>
      <QuickAction
        icon={<Pencil aria-hidden="true" className="size-5" />}
        label="Editar"
        tone="neutral"
        onClick={actionProps.onEdit}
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
      {status !== 'terminated' ? (
        <QuickAction
          icon={<UserX aria-hidden="true" className="size-5" />}
          label="Dar de baja"
          tone="destructive"
          disabled={pending}
          onClick={actionProps.onTerminate}
        />
      ) : null}
    </>
  )
}

function ManagedStatusAction({
  actionProps,
  status,
}: {
  actionProps: PersonnelPanelActionProps
  status: string
}) {
  const { pending } = actionProps
  if (status === 'blocked') {
    return (
      <QuickAction
        icon={<LockOpen aria-hidden="true" className="size-5" />}
        label="Desbloquear"
        tone="success"
        disabled={pending}
        onClick={actionProps.onUnblock}
      />
    )
  }
  if (status === 'terminated') {
    return (
      <QuickAction
        icon={<RotateCcw aria-hidden="true" className="size-5" />}
        label="Reactivar"
        tone="success"
        disabled={pending}
        onClick={actionProps.onReactivate}
      />
    )
  }
  return null
}

function PanelQuickActions({
  actionProps,
  canManage,
  canRequest,
}: {
  actionProps: PersonnelPanelActionProps
  canManage: boolean
  canRequest: boolean
}) {
  return (
    <QuickActionGrid>
      <RequestChangeActions
        actionProps={actionProps}
        canManage={canManage}
        canRequest={canRequest}
      />
      {canManage ? (
        <ManagedStatusAction
          actionProps={actionProps}
          status={actionProps.person.administrativeStatus}
        />
      ) : null}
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
        label="Correo electrónico"
        value={person.email ?? '—'}
        copyValue={person.email ?? undefined}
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
  const label = person.scheduleName ?? (days || 'Sin horario')
  return (
    <InfoBlock
      title="Horario"
      icon={<Clock aria-hidden="true" className="size-3.5" />}
    >
      <p className="text-sm font-medium">
        {label}: {person.scheduleStartTime} - {person.scheduleEndTime}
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
  canManage,
  canRequest,
  onClose,
}: {
  person: Personnel
  mediaSection: ReactNode
  documents: SignedDocument[]
  nodes: LocationNode[]
  units: OrganizationalUnit[]
  actionProps: PersonnelPanelActionProps
  canManage: boolean
  canRequest: boolean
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
        {hasQuickActions(person, canManage, canRequest) ? (
          <PanelSection title="Acciones rápidas" framed={false}>
            <PanelQuickActions
              actionProps={actionProps}
              canManage={canManage}
              canRequest={canRequest}
            />
          </PanelSection>
        ) : null}
        {mediaSection}
        <PersonPassSection personId={person.id} />
        <SignedDocumentsPanel
          title="Historial de responsivas"
          documents={documents}
          emptyText="No hay responsivas firmadas registradas."
        />
      </div>
    </DetailPanel>
  )
}
