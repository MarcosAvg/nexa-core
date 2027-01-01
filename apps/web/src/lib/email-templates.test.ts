import { describe, expect, it } from 'vitest'

import {
  QR_EMAIL_PLACEHOLDERS,
  RESPONSIVA_EMAIL_PLACEHOLDERS,
  formatTemplateDate,
  renderEmailTemplate,
} from './email-templates'

describe('plantillas de correo', () => {
  it('sustituye marcadores conocidos, vacía nulos y conserva desconocidos', () => {
    const rendered = renderEmailTemplate(
      {
        subject: 'Hola {nombre} {desconocido}',
        body: '{nombre}|{motivo}|{vacio}|{nulo}\n{otro}',
      },
      {
        nombre: 'Ana Pérez',
        motivo: 'Olvido',
        vacio: '',
        nulo: null,
        otro: undefined,
      },
    )
    expect(rendered).toEqual({
      subject: 'Hola Ana Pérez {desconocido}',
      body: 'Ana Pérez|Olvido||\n',
    })
  })

  it('define los marcadores disponibles para pase y responsiva', () => {
    expect(QR_EMAIL_PLACEHOLDERS).toEqual([
      '{nombre}',
      '{motivo}',
      '{medio}',
      '{empleado}',
      '{unidad}',
      '{edificio}',
      '{fecha}',
      '{organizacion}',
      '{enlace}',
    ])
    expect(RESPONSIVA_EMAIL_PLACEHOLDERS).toEqual([
      '{nombre}',
      '{tipo}',
      '{folio}',
      '{empleado}',
      '{unidad}',
      '{fecha}',
      '{organizacion}',
    ])
    expect(RESPONSIVA_EMAIL_PLACEHOLDERS).not.toContain('{enlace}')
  })

  it('formatea la fecha en la zona horaria configurada', () => {
    expect(
      formatTemplateDate('2027-01-02T05:00:00.000Z', 'America/Monterrey'),
    ).toContain('1')
    expect(formatTemplateDate('2027-01-02T05:00:00.000Z', 'UTC')).toContain('2')
  })
})
