import { describe, expect, it } from 'vitest'

import {
  effectiveExportMediaTypeIds,
  toggleExportMediaTypeId,
} from './export-selection'

describe('selección de medios para exportación de personal', () => {
  it('usa todos los medios por defecto y descarta ids ajenos', () => {
    expect(effectiveExportMediaTypeIds(null, ['a', 'b'])).toEqual(['a', 'b'])
    expect(effectiveExportMediaTypeIds(['b', 'x'], ['a', 'b'])).toEqual(['b'])
  })

  it('alterna la selección y conserva al menos un medio', () => {
    expect(toggleExportMediaTypeId(['a'], 'b')).toEqual(['a', 'b'])
    expect(toggleExportMediaTypeId(['a', 'b'], 'a')).toEqual(['b'])
    expect(toggleExportMediaTypeId(['a'], 'a')).toEqual(['a'])
  })
})
