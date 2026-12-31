import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { PersonAccessOptions } from '../schemas'
import { AccessBuildingSection } from './person-access-building'

const options: PersonAccessOptions = {
  buildings: [
    {
      id: 'building-1',
      name: 'Central',
      floors: [{ id: 'floor-1', buildingId: 'building-1', name: 'Piso 1' }],
      specialAccesses: [],
    },
  ],
  mediaTypes: [
    {
      id: 'rfid',
      name: 'RFID',
      color: 'blue',
      buildingIds: ['building-1'],
      floorIds: ['floor-1'],
      specialAccessIds: [],
    },
    {
      id: 'kone',
      name: 'KONE',
      color: 'emerald',
      buildingIds: ['building-1'],
      floorIds: ['floor-1'],
      specialAccessIds: [],
    },
  ],
}

describe('AccessBuildingSection', () => {
  it('diferencia los tipos de medio con su color de paleta', () => {
    const markup = renderToStaticMarkup(
      <AccessBuildingSection
        options={options}
        building={options.buildings[0]!}
        floors={{ rfid: ['floor-1'] }}
        specials={{}}
        isBase={false}
        onFloorsChange={() => {}}
        onSpecialsChange={() => {}}
      />,
    )
    expect(markup).toContain('RFID')
    expect(markup).toContain('KONE')
    expect(markup).toContain('--media-color:var(--media-blue)')
    expect(markup).toContain('--media-color:var(--media-emerald)')
    expect(markup).toContain('aria-pressed="true"')
  })
})
