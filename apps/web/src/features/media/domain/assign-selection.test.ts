import { describe, expect, it } from 'vitest'

import type { Media } from '../schemas'
import {
  assignActionLabel,
  canCreateMedia,
  isExactAvailable,
} from './assign-selection'

function media(status: string, mediaTypeId = 'type-1'): Media {
  return {
    id: 'media-1',
    mediaTypeId,
    mediaTypeName: 'Tarjeta',
    mediaTypeColor: 'blue',
    identifier: 'A-001',
    status,
    notes: null,
    typeBuildingIds: ['building-1'],
    hasFloors: true,
    requiresProgramming: false,
    requiresResponsiva: true,
    requiresIdentifier: true,
    assignedPersonId: null,
    assignedPersonName: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
}

describe('selección de medio para asignación', () => {
  it('solo acepta un folio disponible del tipo permitido', () => {
    expect(isExactAvailable(media('available'), '')).toBe(true)
    expect(isExactAvailable(media('available'), 'type-1')).toBe(true)
    expect(isExactAvailable(media('available'), 'type-2')).toBe(false)
    expect(isExactAvailable(media('assigned'), '')).toBe(false)
    expect(isExactAvailable(null, '')).toBe(false)
  })

  it('permite crear solo cuando el folio no existe y ya no se está buscando', () => {
    expect(
      canCreateMedia({
        typeId: 'type-1',
        identifier: 'A-002',
        checking: false,
        exact: null,
      }),
    ).toBe(true)
    expect(
      canCreateMedia({
        typeId: '',
        identifier: 'A-002',
        checking: false,
        exact: null,
      }),
    ).toBe(false)
    expect(
      canCreateMedia({
        typeId: 'type-1',
        identifier: 'A-002',
        checking: true,
        exact: null,
      }),
    ).toBe(false)
    expect(
      canCreateMedia({
        typeId: 'type-1',
        identifier: 'A-001',
        checking: false,
        exact: media('assigned'),
      }),
    ).toBe(false)
  })

  it('cambia la etiqueta de la acción según el estado', () => {
    expect(assignActionLabel(true, true, false)).toBe('Asignar')
    expect(assignActionLabel(false, true, false)).toBe('Crear y asignar')
    expect(assignActionLabel(false, true, true)).toBe('Sí, crear y asignar')
    expect(assignActionLabel(false, false, false)).toBe('Asignar')
  })
})
