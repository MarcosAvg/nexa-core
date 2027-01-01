import { describe, expect, it } from 'vitest'

import {
  cleanPhone,
  deterministicUuid,
  finalDeliveryPlan,
  mapMediaColor,
  mapPersonStatus,
  mapScheduleDays,
  parseTemplateContent,
} from '../../src/legacy-import/transforms.js'

describe('transformaciones de migración', () => {
  it('genera UUID deterministas distintos por tabla', () => {
    const a = deterministicUuid('floors', '10')
    expect(a).toBe(deterministicUuid('floors', '10'))
    expect(a).not.toBe(deterministicUuid('buildings', '10'))
    expect(a).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    )
  })

  it('mapea días, colores y estados', () => {
    expect(
      mapScheduleDays(['Lunes', 'Miércoles', 'Sábado', 'Domingo', 'otro']),
    ).toEqual([1, 3, 6, 7])
    expect(mapMediaColor('sky')).toBe('blue')
    expect(mapMediaColor('indigo')).toBe('violet')
    expect(mapMediaColor('emerald')).toBe('emerald')
    expect(mapPersonStatus('inactive')).toBe('terminated')
    expect(mapPersonStatus('baja')).toBe('terminated')
    expect(mapPersonStatus('blocked')).toBe('blocked')
  })

  it('convierte plantillas JSON a párrafos y limpia teléfonos', () => {
    expect(parseTemplateContent('["Primero","Segundo"]')).toBe(
      'Primero\n\nSegundo',
    )
    expect(parseTemplateContent('Texto libre')).toBe('Texto libre')
    expect(cleanPhone('  12345 ')).toBe('12345')
    expect(cleanPhone('   ')).toBeNull()
  })

  it('clasifica entrega de medios', () => {
    expect(
      finalDeliveryPlan({
        oldStatus: 'active',
        responsivaStatus: 'legacy',
        hasValidDocument: false,
        hasActiveAssignment: true,
      }),
    ).toBe('legacy')
    expect(
      finalDeliveryPlan({
        oldStatus: 'active',
        responsivaStatus: 'unsigned',
        hasValidDocument: false,
        hasActiveAssignment: true,
      }),
    ).toBe('assigned')
    expect(
      finalDeliveryPlan({
        oldStatus: 'active',
        responsivaStatus: 'legacy',
        hasValidDocument: true,
        hasActiveAssignment: true,
      }),
    ).toBe('pdf')
  })
})
