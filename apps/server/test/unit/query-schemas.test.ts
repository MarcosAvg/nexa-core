import { describe, expect, it } from 'vitest'

import { mediaListQuerySchema } from '../../src/media/schemas.js'
import { personnelListQuerySchema } from '../../src/personnel/schemas.js'
import { pendingDeliveriesQuerySchema } from '../../src/deliveries/schemas.js'
import { ticketListQuerySchema } from '../../src/tickets/schemas.js'

const idA = '7f2f7a8a-3a5d-4b5e-9a1b-1d2e3f4a5b6c'
const idB = '7f2f7a8a-3a5d-4b5e-9a1b-1d2e3f4a5b6d'

describe('filtros de lista multi-valor', () => {
  it('lee valores separados por coma en personal', () => {
    const parsed = personnelListQuerySchema.parse({
      administrativeStatus: 'active,blocked',
      buildingId: `${idA},${idB}`,
      inProcess: 'true,false',
      baseFloorId: idA,
      mediaTypeId: idB,
    })
    expect(parsed.administrativeStatus).toEqual(['active', 'blocked'])
    expect(parsed.buildingId).toEqual([idA, idB])
    expect(parsed.inProcess).toEqual(['true', 'false'])
    expect(parsed.baseFloorId).toEqual([idA])
    expect(parsed.mediaTypeId).toEqual([idB])
  })

  it('lee medios, entregas y tiquets con arreglos', () => {
    expect(
      mediaListQuerySchema.parse({ status: 'available,assigned' }).status,
    ).toEqual(['available', 'assigned'])
    expect(
      pendingDeliveriesQuerySchema.parse({
        origin: 'assignment,replacement',
        step: 'program,deliver',
        organizationalUnitId: idA,
      }),
    ).toMatchObject({
      origin: ['assignment', 'replacement'],
      step: ['program', 'deliver'],
      organizationalUnitId: [idA],
    })
    expect(
      ticketListQuerySchema.parse({
        status: 'open,paused',
        type: 'block,assignment',
        search: 'ANA',
        buildingId: idA,
      }),
    ).toMatchObject({
      status: ['open', 'paused'],
      type: ['block', 'assignment'],
      search: 'ANA',
      buildingId: [idA],
    })
  })

  it('rechaza valores inválidos dentro de la lista', () => {
    expect(
      personnelListQuerySchema.safeParse({
        administrativeStatus: 'active,inventado',
      }).success,
    ).toBe(false)
  })
})
