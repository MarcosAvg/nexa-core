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
      'Da de baja a una persona existente. Indica el destino de sus medios activos y el motivo.',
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
      'Solicita reponer un medio asignado por otro disponible del mismo tipo y captura el destino del anterior.',
  },
}
