import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { Personnel } from '@/features/personnel'
import type { LocationNode, OrganizationalUnit } from '@/features/structure'

import type { DirectoryContact } from '../schemas'
import { AddContactResults } from './add-contact-results'
import { DirectoryHeader } from './directory-header'
import { DirectoryTable } from './directory-table'

const contact: DirectoryContact = {
  personId: 'person-1',
  firstName: 'Ana',
  lastName: 'Pérez',
  employeeNumber: 'EMP-1',
  email: 'ana@example.com',
  phone: '812 020 1182',
  organizationalUnitId: 'unit-1',
  organizationalUnitName: 'Dirección General',
  buildingId: 'building-1',
  buildingName: 'Edificio Central',
  baseFloorId: 'floor-1',
  baseFloorName: 'Piso 1',
  createdAt: '2027-01-01T00:00:00.000Z',
}

const units: OrganizationalUnit[] = [
  {
    id: 'unit-1',
    parentId: null,
    name: 'Dirección General',
    isActive: true,
  },
  {
    id: 'unit-2',
    parentId: null,
    name: 'Operaciones Norte',
    isActive: true,
  },
]

const nodes: LocationNode[] = [
  {
    id: 'building-1',
    parentId: null,
    nodeTypeId: 'type-building',
    semanticKind: 'building',
    name: 'Edificio Central',
    hasAccessControl: false,
    isActive: true,
  },
  {
    id: 'building-2',
    parentId: null,
    nodeTypeId: 'type-building',
    semanticKind: 'building',
    name: 'Edificio Norte',
    hasAccessControl: false,
    isActive: true,
  },
]

function person(overrides: Partial<Personnel> = {}): Personnel {
  return {
    id: 'person-1',
    firstName: 'Ana',
    lastName: 'Pérez',
    employeeNumber: 'EMP-1',
    email: 'ana@example.com',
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
    ...overrides,
  }
}

describe('encabezado del directorio', () => {
  it('muestra acciones del encabezado según permisos', () => {
    const basic = renderToStaticMarkup(
      <DirectoryHeader
        canManage={false}
        canEmailAll={false}
        onAdd={() => {}}
        onEmailAll={() => {}}
        exportAction={<span>Exportar</span>}
      />,
    )
    expect(basic).toContain('Directorio de contactos')
    expect(basic).toContain('Exportar')
    expect(basic).not.toContain('Agregar contacto')
    expect(basic).not.toContain('Enviar correo a todos')

    const full = renderToStaticMarkup(
      <DirectoryHeader
        canManage
        canEmailAll
        onAdd={() => {}}
        onEmailAll={() => {}}
        exportAction={<span>Exportar</span>}
      />,
    )
    expect(full).toContain('Agregar contacto')
    expect(full).toContain('Enviar correo a todos')
  })
})

describe('tabla y tarjetas del directorio', () => {
  it('muestra datos, ubicación y acciones del contacto', () => {
    const markup = renderToStaticMarkup(
      <DirectoryTable
        contacts={[contact]}
        canManage
        onOpenPerson={() => {}}
        onRemove={() => {}}
      />,
    )
    expect(markup).toContain('Ana Pérez')
    expect(markup).toContain('Dirección General')
    expect(markup).toContain('Edificio Central · Piso 1')
    expect(markup).toContain('812 020 1182')
    expect(markup).toContain('ana@example.com')
    expect(markup).toContain('Copiar correo')
    expect(markup).toContain('Enviar correo')
    expect(markup).toContain('Quitar del directorio')
    expect(markup).toContain('size-11')
    expect(markup).not.toContain('size-9')
  })

  it('deshabilita correo sin datos y muestra guiones', () => {
    const markup = renderToStaticMarkup(
      <DirectoryTable
        contacts={[{ ...contact, phone: null, email: null }]}
        canManage={false}
        onRemove={() => {}}
      />,
    )
    expect(markup).toContain('—')
    expect(markup).not.toContain('Quitar del directorio')
    expect(markup).toMatch(/aria-label="Copiar correo"[^>]*disabled/)
    expect(markup).toMatch(/aria-label="Enviar correo"[^>]*disabled/)
  })
})

describe('resultados del selector de contacto', () => {
  it('marca personas existentes y muestra meta del candidato', () => {
    const markup = renderToStaticMarkup(
      <AddContactResults
        people={[
          person(),
          person({
            id: 'person-2',
            firstName: 'Beto',
            lastName: 'Norteño',
            employeeNumber: 'EMP-2',
            email: 'beto@example.com',
            organizationalUnitId: 'unit-2',
            buildingId: 'building-2',
          }),
        ]}
        existingPersonIds={new Set(['person-1'])}
        units={units}
        nodes={nodes}
        selectedPersonId="person-2"
        onSelect={() => {}}
      />,
    )
    expect(markup).toContain('Ya está en el directorio')
    expect(markup).toContain('Beto Norteño')
    expect(markup).toContain('EMP-2 · Operaciones Norte · Edificio Norte')
    expect(markup).toContain('aria-pressed="true"')
  })
})
