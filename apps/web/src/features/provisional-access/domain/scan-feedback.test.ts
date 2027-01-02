import { describe, expect, it } from 'vitest'

import {
  errorFeedback,
  missingFloorFeedback,
  unknownErrorFeedback,
} from './scan-feedback'

describe('errorFeedback', () => {
  it('marca el cooldown como advertencia con el mensaje del servidor', () => {
    expect(
      errorFeedback({ code: 'cooldown', message: 'Espera 45 s.' }),
    ).toEqual({
      tone: 'warning',
      title: 'Ya registrado hace un momento',
      message: 'Espera 45 s.',
    })
  })

  it('distingue pases inválidos o no aplicables y persona no activa', () => {
    expect(
      errorFeedback({ code: 'invalid_pass', message: 'Revocado' }).title,
    ).toBe('QR no válido')
    expect(
      errorFeedback({ code: 'pass_not_applicable', message: 'No aplica' })
        .title,
    ).toBe('Pase no aplicable al edificio')
    expect(
      errorFeedback({ code: 'invalid_state', message: 'No activa' }).title,
    ).toBe('Persona no activa')
  })

  it('avisa cuando falta el piso del edificio', () => {
    expect(missingFloorFeedback()).toMatchObject({
      tone: 'danger',
      title: 'Sin piso de ingreso',
    })
  })

  it('usa mensajes genéricos para errores desconocidos', () => {
    expect(errorFeedback({ code: 'otro', message: '' })).toMatchObject({
      tone: 'danger',
      title: 'No se pudo registrar',
      message: 'No se pudo completar el registro.',
    })
    expect(unknownErrorFeedback()).toMatchObject({
      tone: 'danger',
      title: 'No se pudo registrar',
    })
  })
})
