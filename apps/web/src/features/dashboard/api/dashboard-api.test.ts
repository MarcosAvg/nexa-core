import { afterEach, expect, it, vi } from 'vitest'

import {
  downloadPersonnelGrowthExport,
  fetchPersonnelGrowth,
} from './dashboard-api'

const emptyGrowth = {
  startDate: '2025-01-10',
  endDate: '2027-01-01',
  minCreatedDate: '2025-01-10',
  totals: { initial: 0, final: 0, increment: 0, percent: null },
  byUnit: [],
  byBuilding: [],
  byFloor: [],
}

afterEach(() => {
  vi.unstubAllGlobals()
})

it('arma las URLs de consulta y exportación con filtros', async () => {
  const fetchMock = vi.fn((url: string) =>
    Promise.resolve(
      url.includes('/export')
        ? ({
            ok: true,
            status: 200,
            blob: async () => new Blob(['xlsx']),
          } as Response)
        : ({
            ok: true,
            status: 200,
            json: async () => emptyGrowth,
          } as Response),
    ),
  )
  vi.stubGlobal('fetch', fetchMock)

  const query = {
    from: '2025-02-01',
    to: '2025-02-28',
    mediaTypeId: 'type-1',
  }
  await fetchPersonnelGrowth(query)
  await downloadPersonnelGrowthExport(query)
  expect(fetchMock).toHaveBeenNthCalledWith(
    1,
    '/api/dashboard/personnel/growth?from=2025-02-01&to=2025-02-28&mediaTypeId=type-1',
    expect.any(Object),
  )
  expect(fetchMock).toHaveBeenNthCalledWith(
    2,
    '/api/dashboard/personnel/growth/export?from=2025-02-01&to=2025-02-28&mediaTypeId=type-1',
    expect.any(Object),
  )
})

it('omite la interrogación cuando no hay filtros', async () => {
  const fetchMock = vi.fn((url: string) =>
    Promise.resolve(
      url.includes('/export')
        ? ({
            ok: true,
            status: 200,
            blob: async () => new Blob(['xlsx']),
          } as Response)
        : ({
            ok: true,
            status: 200,
            json: async () => emptyGrowth,
          } as Response),
    ),
  )
  vi.stubGlobal('fetch', fetchMock)

  await fetchPersonnelGrowth({})
  await downloadPersonnelGrowthExport({})
  expect(fetchMock).toHaveBeenNthCalledWith(
    1,
    '/api/dashboard/personnel/growth',
    expect.any(Object),
  )
  expect(fetchMock).toHaveBeenNthCalledWith(
    2,
    '/api/dashboard/personnel/growth/export',
    expect.any(Object),
  )
})
