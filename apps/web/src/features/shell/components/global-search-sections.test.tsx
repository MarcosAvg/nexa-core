import { createElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { Users } from 'lucide-react'

import type { Media } from '@/features/media'
import type { Personnel } from '@/features/personnel'

import type { NavItem } from '../navigation'
import { GlobalSearchSections } from './global-search-sections'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) =>
    createElement('a', { href: to }, children),
}))

const moduleItem: NavItem = {
  to: '/personal',
  label: 'Personal',
  icon: Users,
  capability: 'personnel.view',
}

const person: Personnel = {
  id: 'person-1',
  firstName: 'Ana',
  lastName: 'Pérez',
  employeeNumber: null,
  email: null,
  phone: null,
  organizationalUnitId: 'unit-1',
  areaTeam: 'Seguridad',
  position: 'Guardia',
  buildingId: 'building-1',
  baseFloorId: 'floor-1',
  scheduleStartTime: '08:00',
  scheduleEndTime: '17:00',
  scheduleId: 'schedule-1',
  scheduleName: 'Lunes a viernes',
  scheduleDays: [1, 2, 3, 4, 5],
  administrativeStatus: 'active',
  userId: null,
  accessSituation: 'without_access',
  inProcess: false,
  media: [],
  floorAccess: [],
  specialAccesses: [],
  createdAt: '2027-01-01T00:00:00.000Z',
  updatedAt: '2027-01-01T00:00:00.000Z',
}

const media: Media = {
  id: 'media-1',
  mediaTypeId: 'type-1',
  mediaTypeName: 'Tarjeta RFID',
  mediaTypeColor: 'blue',
  identifier: null,
  status: 'available',
  typeBuildingIds: [],
  requiresProgramming: false,
  requiresResponsiva: true,
  requiresIdentifier: true,
  assignedPersonId: null,
  assignedPersonName: null,
  createdAt: '2027-01-01T00:00:00.000Z',
  updatedAt: '2027-01-01T00:00:00.000Z',
}

it('muestra módulos, personal y medios con sus datos', () => {
  const markup = renderToStaticMarkup(
    <GlobalSearchSections
      modules={[moduleItem]}
      personnel={[person]}
      media={[media]}
      loading={false}
      error={null}
      term="ana"
      onSelectModule={() => {}}
      onPerson={() => {}}
      onMedia={() => {}}
    />,
  )
  expect(markup).toContain('Módulos')
  expect(markup).toContain('Personal')
  expect(markup).toContain('Medios')
  expect(markup).toContain('Ana Pérez')
  expect(markup).toContain('Sin número')
  expect(markup).toContain('Sin correo')
  expect(markup).toContain('Tarjeta RFID')
  expect(markup).toContain('Sin folio')
  expect(markup).toContain('Sin asignar')
})

it('muestra carga y omite secciones vacías', () => {
  const loading = renderToStaticMarkup(
    <GlobalSearchSections
      modules={[]}
      personnel={[]}
      media={[]}
      loading
      error={null}
      term="ana"
      onSelectModule={() => {}}
      onPerson={() => {}}
      onMedia={() => {}}
    />,
  )
  expect(loading).toContain('Buscando')
  expect(loading).not.toContain('Personal')
  expect(loading).not.toContain('Medios')

  const empty = renderToStaticMarkup(
    <GlobalSearchSections
      modules={[]}
      personnel={[]}
      media={[]}
      loading={false}
      error={null}
      term="zzz"
      onSelectModule={() => {}}
      onPerson={() => {}}
      onMedia={() => {}}
    />,
  )
  expect(empty).toContain('Sin resultados')
  expect(empty).toContain('zzz')
})
