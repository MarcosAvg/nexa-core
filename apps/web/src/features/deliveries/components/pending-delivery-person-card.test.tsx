import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { PendingDeliveryPerson } from '../schemas'
import { PendingDeliveryPersonCard } from './pending-delivery-person-card'

const person: PendingDeliveryPerson = {
  personId: 'person-1',
  personName: 'María Fernanda López García',
  employeeNumber: 'EMP-10482',
  unitName: 'Dirección de Operaciones',
  position: 'Coordinadora de Logística',
  areaTeam: 'Logística y Distribución',
  email: 'maria.lopez@nexa.mx',
  buildingName: 'Edificio Central',
  floorName: 'Piso 3',
  scheduleStartTime: '08:00',
  scheduleEndTime: '17:00',
  pendingCount: 1,
  deliveries: [
    {
      assignmentId: 'assignment-1',
      mediaId: 'media-1',
      identifier: 'LT-00412',
      mediaTypeId: 'type-1',
      mediaTypeName: 'Laptop',
      mediaTypeColor: '#3b82f6',
      origin: 'assignment',
      assignedAt: '2026-12-18T10:00:00.000Z',
      programmedAt: null,
      requiresProgramming: false,
      requiresResponsiva: true,
    },
  ],
}

describe('PendingDeliveryPersonCard', () => {
  it('muestra los datos detallados de la persona y separa los medios pendientes', () => {
    const markup = renderToStaticMarkup(
      <PendingDeliveryPersonCard person={person} />,
    )
    expect(markup).toContain('María Fernanda López García')
    expect(markup).toContain('Coordinadora de Logística')
    expect(markup).toContain('EMP-10482')
    expect(markup).toContain('Dirección de Operaciones')
    expect(markup).toContain('Logística y Distribución')
    expect(markup).toContain('Edificio Central · Piso 3')
    expect(markup).toContain('maria.lopez@nexa.mx')
    expect(markup).toContain('08:00 – 17:00')
    expect(markup).toContain('Medios pendientes (1)')
    expect(markup).toContain('LT-00412')
  })

  it('usa valores de reemplazo cuando faltan datos de la persona', () => {
    const markup = renderToStaticMarkup(
      <PendingDeliveryPersonCard
        person={{
          ...person,
          employeeNumber: null,
          unitName: null,
          email: null,
          buildingName: null,
          floorName: null,
        }}
      />,
    )
    expect(markup).toContain('Sin número')
    expect(markup).toContain('Correo')
    expect(markup.match(/—/g)?.length).toBeGreaterThanOrEqual(4)
  })
})
