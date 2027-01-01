import { describe, expect, it } from 'vitest'

import type { DirectoryContact } from '../schemas'
import { contactEmails, contactFullName, contactLocation } from './contact'

const baseContact: DirectoryContact = {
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

describe('contacto del directorio', () => {
  it('arma nombre y ubicación legibles', () => {
    expect(contactFullName(baseContact)).toBe('Ana Pérez')
    expect(contactFullName({ firstName: ' Ana ', lastName: ' Pérez ' })).toBe(
      'Ana Pérez',
    )
    expect(contactLocation(baseContact)).toBe('Edificio Central · Piso 1')
  })

  it('normaliza, deduplica y ordena correos ignorando vacíos', () => {
    const contacts: DirectoryContact[] = [
      { ...baseContact, email: ' Ana@Example.com ' },
      { ...baseContact, email: 'ana@example.com' },
      { ...baseContact, email: null },
      { ...baseContact, email: '' },
      { ...baseContact, email: 'beto@example.com' },
    ]
    expect(contactEmails(contacts)).toEqual([
      'ana@example.com',
      'beto@example.com',
    ])
    expect(contactEmails([])).toEqual([])
  })
})
