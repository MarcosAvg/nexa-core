export const ticketTypeLabels: Record<string, string> = {
  creation: 'Alta',
  modification: 'Modificación',
  termination: 'Baja',
  block: 'Bloqueo',
  failure_report: 'Reporte de falla',
  replacement: 'Reposición',
  assignment: 'Asignación de medio',
}

export const ticketStatusLabels: Record<string, string> = {
  open: 'Abierto',
  in_progress: 'En atención',
  paused: 'Pausado',
  resolved: 'Resuelto',
  rejected: 'Rechazado',
  cancelled: 'Cancelado',
}

export const formatDateTime = (value: string): string =>
  new Intl.DateTimeFormat('es-MX', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
