import type { ImportSheet } from './contract.js'

export const SHEET_INFO: Record<
  ImportSheet,
  { title: string; description: string }
> = {
  creation: {
    title: 'Alta de persona',
    description:
      'Registra una persona nueva y sus accesos autorizados. Los medios se asignan al atender el tiquet.',
  },
  modification: {
    title: 'Modificación de persona',
    description:
      'Actualiza solo los campos capturados; deja vacío lo que no cambie. Usa Acción y Pisos para modificar accesos.',
  },
  termination: {
    title: 'Baja de persona',
    description:
      'Solicita dar de baja a una persona existente. Captura el motivo u observaciones; el destino de los medios lo define quien atiende el tiquet.',
  },
  block: {
    title: 'Bloqueo de persona',
    description:
      'Bloquea temporalmente a una persona existente. Captura el motivo del bloqueo.',
  },
  assignment: {
    title: 'Asignación de medio',
    description:
      'Solicita un medio cuando la persona ya tiene accesos autorizados de ese tipo y le falta el medio o requiere uno adicional. Para agregar accesos usa Modificaciones.',
  },
  failure_report: {
    title: 'Reporte de falla',
    description:
      'Reporta una falla sobre un medio existente identificado por tipo y folio; captura todo el detalle en la descripción del problema.',
  },
  replacement: {
    title: 'Reposición de medio',
    description:
      'Solicita reponer un medio asignado por daño o pérdida. Indica el medio anterior y el motivo; el medio de reemplazo y el destino del anterior los define quien atiende el tiquet.',
  },
}
