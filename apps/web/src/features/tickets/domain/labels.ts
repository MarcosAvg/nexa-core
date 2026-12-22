export const ticketTypeLabels: Record<string, string> = {
  creation: 'Alta',
  modification: 'Modificación',
  termination: 'Baja',
  block: 'Bloqueo',
  failure_report: 'Reporte de falla',
  replacement: 'Reposición',
}

export const ticketStatusLabels: Record<string, string> = {
  open: 'Abierto',
  in_progress: 'En atención',
  paused: 'Pausado',
  resolved: 'Resuelto',
  rejected: 'Rechazado',
  cancelled: 'Cancelado',
}

export const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export const formatDateTime = (value: string): string =>
  new Intl.DateTimeFormat('es-MX', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
