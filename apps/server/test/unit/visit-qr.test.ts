import { it, expect } from 'vitest'

import { mapVisitVerificationResponse } from '../../src/provisional-access/visit-qr.js'

it('mapea una visita aceptada de Mi Oficina', () => {
  const result = mapVisitVerificationResponse(
    [
      {
        nombre: 'EMPRESAS',
        nombreUsuario: 'HECTOR SILVERIO BARRIENTOS MATAMOROS',
        motivoVisita: 'ENTREGA DE DOCUMENTOS',
        ubicacion: 'Torre Administrativa',
        piso: 12,
        fecha: '2026-12-17T00:00:00',
        hora: '21:36:00',
        folio: '171226T213600000071',
        acompanantes: 0,
        registra: 'BRAYAN SEBASTIAN RICO VARGAS',
        valido: 1,
      },
    ],
    '171226T213600000071',
  )
  expect(result.status).toBe('accepted')
  expect(result.fields).toMatchObject({
    visitorName: 'HECTOR SILVERIO BARRIENTOS MATAMOROS',
    entity: 'EMPRESAS',
    reason: 'ENTREGA DE DOCUMENTOS',
    location: 'Torre Administrativa',
    floor: '12',
    date: '2026-12-17',
    time: '21:36',
    folio: '171226T213600000071',
    companions: 0,
    registeredBy: 'BRAYAN SEBASTIAN RICO VARGAS',
  })
})

it('mapea una visita rechazada', () => {
  const result = mapVisitVerificationResponse(
    [
      {
        nombreUsuario: 'Eugenio Medina Platas',
        motivoVisita: 'Personal sin acceso',
        ubicacion: 'Torre Administrativa',
        piso: 13,
        fecha: '2026-12-16T00:00:00',
        hora: '20:00:00',
        acompanantes: 2,
        registra: 'MARIA DEL ROSARIO GUZMAN LIMON',
        valido: 0,
      },
    ],
    '151226T200000000241',
  )
  expect(result.status).toBe('rejected')
  expect(result.fields.folio).toBe('151226T200000000241')
  expect(result.fields.companions).toBe(2)
})

it('marca no encontrada cuando el arreglo está vacío', () => {
  const result = mapVisitVerificationResponse([], 'FOLIO-1')
  expect(result.status).toBe('not_found')
  expect(result.fields.folio).toBe('FOLIO-1')
})

it('marca respuesta inválida si el payload no es un arreglo', () => {
  const result = mapVisitVerificationResponse({ error: 'nope' }, 'FOLIO-1')
  expect(result.status).toBe('invalid_response')
  expect(result.message).toBeTruthy()
})

it('acepta valido como texto verdadero y normaliza texto vacío a nulo', () => {
  const result = mapVisitVerificationResponse(
    [{ valido: 'true', nombreUsuario: '  ', folio: 'F-2' }],
    'F-1',
  )
  expect(result.status).toBe('accepted')
  expect(result.fields).toMatchObject({
    visitorName: null,
    folio: 'F-2',
  })
})
