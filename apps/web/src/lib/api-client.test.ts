import { afterEach, describe, expect, it, vi } from 'vitest'

import { ApiError, apiFetch } from './api-client'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('apiFetch', () => {
  it('devuelve el JSON en respuestas exitosas', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: 'ok' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      apiFetch<{ status: string }>('/api/health/live'),
    ).resolves.toEqual({ status: 'ok' })
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/health/live',
      expect.objectContaining({ credentials: 'same-origin' }),
    )
  })

  it('convierte errores del servidor en ApiError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: { code: 'validation_error', message: 'Datos inválidos' },
            requestId: 'req-1',
          }),
          { status: 400, headers: { 'content-type': 'application/json' } },
        ),
      ),
    )

    await expect(
      apiFetch('/api/setup', { method: 'POST' }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 400,
      code: 'validation_error',
      message: 'Datos inválidos',
      requestId: 'req-1',
    })
  })

  it('no falla al procesar una respuesta 204', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(null, { status: 204 })),
    )
    await expect(
      apiFetch<void>('/api/auth/logout', { method: 'POST' }),
    ).resolves.toBeUndefined()
  })

  it('expone ApiError con su estado', () => {
    const error = new ApiError({
      status: 401,
      code: 'unauthenticated',
      message: 'Sesión',
    })
    expect(error).toBeInstanceOf(Error)
    expect(error.status).toBe(401)
  })
})
