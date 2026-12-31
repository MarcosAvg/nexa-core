import { describe, expect, it } from 'vitest'

import { personnelSearchSchema } from '../schemas'
import { personnelFilterChips } from './filters'
import { accessSituationTone, personnelStatusTone } from './tone'

describe('tonos de personal', () => {
  it('mapea estados administrativos a tonos semánticos', () => {
    expect(personnelStatusTone('active')).toBe('success')
    expect(personnelStatusTone('blocked')).toBe('warning')
    expect(personnelStatusTone('terminated')).toBe('neutral')
  })

  it('mapea situaciones de acceso a tonos semánticos', () => {
    expect(accessSituationTone('without_access')).toBe('neutral')
    expect(accessSituationTone('partial')).toBe('warning')
    expect(accessSituationTone('complete')).toBe('success')
  })
})

describe('chips de filtros de personal', () => {
  it('describe solo los filtros activos con su parche de limpieza', () => {
    const query = personnelSearchSchema.parse({
      search: 'ana',
      administrativeStatus: 'blocked',
      inProcess: 'true',
    })
    const chips = personnelFilterChips(query, [], [])
    expect(chips.map((chip) => chip.key)).toEqual([
      'search',
      'administrativeStatus:blocked',
      'inProcess:true',
    ])
    expect(chips[0]).toMatchObject({ label: '“ana”', patch: { search: '' } })
    expect(chips[1]).toMatchObject({
      label: 'Bloqueado',
      patch: { administrativeStatus: [] },
    })
    expect(chips[2]).toMatchObject({
      label: 'En proceso',
      patch: { inProcess: [] },
    })
  })
})
