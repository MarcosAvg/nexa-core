import type { SetStateAction } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { MediaUsagePreview } from '../schemas'
import {
  changeThresholdAction,
  exportUsageAction,
  initialUsageState,
  resetUsageState,
  type MediaUsageState,
} from './media-usage-actions'

const api = vi.hoisted(() => ({
  previewMediaUsage: vi.fn(),
  exportMediaUsage: vi.fn(),
  exportMediaUsageZip: vi.fn(),
  downloadMediaUsageTemplate: vi.fn(),
}))

const download = vi.hoisted(() => ({
  saveBlob: vi.fn(),
  datedExportName: vi.fn((name: string, kind: string) => `${name}.${kind}`),
}))

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))

vi.mock('../api/media-usage-api', () => api)
vi.mock('@/lib/download', () => download)
vi.mock('sonner', () => ({ toast }))

function makePreview(
  threshold: number,
  overrides: Partial<MediaUsagePreview> = {},
): MediaUsagePreview {
  return {
    mediaType: { id: 'type-1', name: 'Credencial' },
    threshold,
    totalRows: 1,
    uniqueFolios: 1,
    matchedCount: 1,
    unmatchedCount: 0,
    totalUses: 5,
    averageUses: 5,
    lowUseCount: 0,
    noUseCount: 0,
    duplicates: [],
    matched: [],
    unmatched: [],
    units: [],
    ...overrides,
  }
}

function readyState(overrides: Partial<MediaUsageState> = {}): MediaUsageState {
  return {
    ...initialUsageState(),
    step: 'results',
    file: { name: 'uso.xlsx', base64: 'AAAA' },
    preview: makePreview(10),
    threshold: 10,
    ...overrides,
  }
}

function createHarness(initial = readyState()) {
  let current = initial
  const setState = (updater: SetStateAction<MediaUsageState>) => {
    current = typeof updater === 'function' ? updater(current) : updater
  }
  return {
    get state() {
      return current
    },
    setState,
  }
}

function deferred<T>() {
  let resolve: (value: T) => void = () => {}
  const promise = new Promise<T>((res) => {
    resolve = res
  })
  return { promise, resolve }
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

afterEach(() => {
  vi.clearAllMocks()
})

describe('cambio de umbral', () => {
  it('cambia el umbral y reejecuta la vista previa', async () => {
    api.previewMediaUsage.mockResolvedValueOnce(makePreview(20))
    const harness = createHarness()
    const requestId = { current: 0 }
    changeThresholdAction({
      state: harness.state,
      setState: harness.setState,
      requestId,
      threshold: 20,
    })
    expect(harness.state.threshold).toBe(20)
    expect(harness.state.loading).toBe(true)
    expect(api.previewMediaUsage).toHaveBeenCalledWith({
      fileName: 'uso.xlsx',
      fileBase64: 'AAAA',
      threshold: 20,
    })
    await flush()
    expect(harness.state.loading).toBe(false)
    expect(harness.state.preview?.threshold).toBe(20)
    expect(harness.state.threshold).toBe(20)
  })
})

describe('umbral vacío o fuera de rango', () => {
  it('al vaciar el umbral reejecuta sin override y usa el umbral del servidor', async () => {
    api.previewMediaUsage.mockResolvedValueOnce(makePreview(25))
    const harness = createHarness()
    const requestId = { current: 0 }
    changeThresholdAction({
      state: harness.state,
      setState: harness.setState,
      requestId,
      threshold: null,
    })
    expect(harness.state.threshold).toBeNull()
    const payload = api.previewMediaUsage.mock.calls[0]?.[0]
    expect(payload).not.toHaveProperty('threshold')
    await flush()
    expect(harness.state.preview?.threshold).toBe(25)
    expect(harness.state.threshold).toBe(25)
  })

  it('con umbral fuera de rango reejecuta sin override', async () => {
    api.previewMediaUsage.mockResolvedValueOnce(makePreview(10))
    const harness = createHarness()
    const requestId = { current: 0 }
    changeThresholdAction({
      state: harness.state,
      setState: harness.setState,
      requestId,
      threshold: 10001,
    })
    expect(harness.state.threshold).toBeNull()
    const payload = api.previewMediaUsage.mock.calls[0]?.[0]
    expect(payload).not.toHaveProperty('threshold')
    await flush()
    expect(harness.state.threshold).toBe(10)
  })
})

describe('respuestas obsoletas', () => {
  it('descarta respuestas viejas al volver al umbral actual', async () => {
    const pending = deferred<MediaUsagePreview>()
    api.previewMediaUsage.mockReturnValueOnce(pending.promise)
    const harness = createHarness()
    const requestId = { current: 0 }
    changeThresholdAction({
      state: harness.state,
      setState: harness.setState,
      requestId,
      threshold: 20,
    })
    expect(requestId.current).toBe(1)
    changeThresholdAction({
      state: harness.state,
      setState: harness.setState,
      requestId,
      threshold: 10,
    })
    expect(requestId.current).toBe(2)
    expect(api.previewMediaUsage).toHaveBeenCalledTimes(1)
    expect(harness.state.loading).toBe(false)
    expect(harness.state.threshold).toBe(10)
    pending.resolve(makePreview(20))
    await flush()
    expect(harness.state.preview?.threshold).toBe(10)
    expect(harness.state.threshold).toBe(10)
    expect(harness.state.loading).toBe(false)
  })
})

describe('exportación y reinicio', () => {
  it('exporta XLSX con umbral y unidad seleccionados', async () => {
    const blob = new Blob(['xlsx'])
    api.exportMediaUsage.mockResolvedValueOnce(blob)
    const harness = createHarness(
      readyState({ threshold: 15, selectedUnitId: 'unit-1' }),
    )
    await exportUsageAction({
      state: harness.state,
      setState: harness.setState,
      kind: 'xlsx',
    })
    expect(api.exportMediaUsage).toHaveBeenCalledWith({
      fileName: 'uso.xlsx',
      fileBase64: 'AAAA',
      threshold: 15,
      organizationalUnitId: 'unit-1',
    })
    expect(download.saveBlob).toHaveBeenCalledWith(blob, 'Uso_Credencial.xlsx')
    expect(harness.state.exporting).toBeNull()
    expect(toast.success).toHaveBeenCalled()
  })

  it('reinicia el estado e invalida solicitudes en curso', () => {
    const harness = createHarness(readyState({ threshold: 20, error: 'x' }))
    const requestId = { current: 3 }
    resetUsageState({ setState: harness.setState, requestId })
    expect(requestId.current).toBe(4)
    expect(harness.state).toEqual(initialUsageState())
  })
})
