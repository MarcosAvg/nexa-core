import { expect, it } from 'vitest'

import { VISIT_VERIFICATION_API_BASE } from '../../src/provisional-access/visit-qr.js'
import { verifyExternalVisit } from '../../src/provisional-access/visit-verification.js'

it('consulta la URL externa con el folio codificado y mapea la respuesta', async () => {
  let calledUrl = ''
  const fetcher: typeof fetch = async (input) => {
    calledUrl = String(input)
    return new Response(
      JSON.stringify([
        {
          nombreUsuario: 'Visitante',
          valido: 1,
          folio: 'ABC-1',
        },
      ]),
      { status: 200, headers: { 'content-type': 'application/json' } },
    )
  }
  const result = await verifyExternalVisit('ABC-1', fetcher)
  expect(calledUrl).toBe(`${VISIT_VERIFICATION_API_BASE}ABC-1`)
  expect(result.status).toBe('accepted')
  expect(result.fields.visitorName).toBe('Visitante')
})

it('devuelve invalid_response cuando el servicio externo responde error HTTP', async () => {
  const fetcher: typeof fetch = async () =>
    new Response('error', { status: 503 })
  const result = await verifyExternalVisit('ABC-1', fetcher)
  expect(result.status).toBe('invalid_response')
  expect(result.message).toContain('503')
})

it('devuelve invalid_response cuando la respuesta no es JSON', async () => {
  const fetcher: typeof fetch = async () =>
    new Response('no es json', { status: 200 })
  const result = await verifyExternalVisit('ABC-1', fetcher)
  expect(result.status).toBe('invalid_response')
  expect(result.message).toContain('no se pudo leer')
})

it('devuelve invalid_response cuando falla la conexión', async () => {
  const fetcher: typeof fetch = async () => {
    throw new TypeError('network down')
  }
  const result = await verifyExternalVisit('ABC-1', fetcher)
  expect(result.status).toBe('invalid_response')
  expect(result.message).toContain('No se pudo consultar')
})

it('cancela la consulta agotado el tiempo y lo informa', async () => {
  const fetcher: typeof fetch = (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        const error = new Error('aborted')
        error.name = 'AbortError'
        reject(error)
      })
    })
  const result = await verifyExternalVisit('ABC-1', fetcher, 10)
  expect(result.status).toBe('invalid_response')
  expect(result.message).toContain('tardó demasiado')
})
