import { expect, it } from 'vitest'

import { visitFeedback } from './scan-feedback'

const fields = { visitorName: 'Visitante', folio: 'FOLIO-1' }

it('marca aceptada en verde y conserva los campos de la visita', () => {
  const feedback = visitFeedback({
    status: 'accepted',
    fields,
  })
  expect(feedback).toMatchObject({
    tone: 'success',
    title: 'Visita ACEPTADA',
    visit: fields,
  })
  expect(feedback.message).toContain('solo lectura')
})

it('marca rechazada o inexistente en rojo y explica si no se pudo verificar', () => {
  expect(visitFeedback({ status: 'rejected', fields })).toMatchObject({
    tone: 'danger',
    title: 'Visita RECHAZADA',
    visit: fields,
  })
  expect(visitFeedback({ status: 'not_found', fields })).toMatchObject({
    tone: 'danger',
    title: 'NO EXISTE REGISTRO',
  })
  expect(
    visitFeedback({
      status: 'invalid_response',
      fields,
      message: 'Servicio caído',
    }),
  ).toMatchObject({
    tone: 'danger',
    title: 'No se pudo verificar la visita',
    message: 'Servicio caído',
  })
})
