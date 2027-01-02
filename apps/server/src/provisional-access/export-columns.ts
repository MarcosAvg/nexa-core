import type { ExportColumn } from '../exports/layout.js'
import type { ExportTone } from '../exports/style.js'
import {
  PROVISIONAL_ACCESS_STATUS_LABELS,
  type PersonSummary,
} from './aggregate.js'
import type { ProvisionalEntryDto } from './entry-read.js'

export type EvidenceRow = {
  section: string
  concept: string
  value: number | string
  percent: string
}

export function evidenceColumns(): ExportColumn<EvidenceRow>[] {
  return [
    {
      group: 'Evidencia',
      header: 'Sección',
      value: (r) => r.section,
      width: 20,
    },
    {
      group: 'Evidencia',
      header: 'Concepto',
      value: (r) => r.concept,
      width: 46,
    },
    {
      group: 'Evidencia',
      header: 'Valor',
      value: (r) => r.value,
      align: 'right',
      width: 16,
    },
    {
      group: 'Evidencia',
      header: '% del total',
      value: (r) => r.percent,
      align: 'right',
      width: 14,
    },
  ]
}

function reincidenceSummaryColumns(): ExportColumn<PersonSummary>[] {
  return [
    {
      group: 'Persona',
      header: 'Nombre',
      value: (p) => p.personName,
      width: 32,
    },
    {
      group: 'Persona',
      header: '# empleado',
      value: (p) => p.employeeNumber ?? '—',
      width: 14,
    },
    {
      group: 'Persona',
      header: 'Unidad',
      value: (p) => p.organizationalUnitName,
      width: 26,
    },
    {
      group: 'Persona',
      header: 'Edificio base',
      value: (p) => p.buildingName,
      width: 20,
    },
    {
      group: 'Reincidencia',
      header: 'Registros',
      value: (p) => p.count,
      align: 'center',
      width: 12,
      tone: (p) =>
        p.count >= 3 ? 'danger' : p.count >= 2 ? 'warning' : undefined,
    },
    {
      group: 'Reincidencia',
      header: 'Motivos',
      value: (p) => p.reasons.map((r) => `${r.name} (${r.count})`).join('; '),
      width: 48,
    },
  ]
}

function reincidenceHistoryColumns(): ExportColumn<PersonSummary>[] {
  return [
    {
      group: 'Historial',
      header: 'Primera vez',
      value: (p) => new Date(p.firstAt),
      numFmt: 'dd/mm/yyyy hh:mm',
      width: 18,
    },
    {
      group: 'Historial',
      header: 'Última vez',
      value: (p) => new Date(p.lastAt),
      numFmt: 'dd/mm/yyyy hh:mm',
      width: 18,
    },
    {
      group: 'Historial',
      header: 'Operadores',
      value: (p) => p.operators.join(', '),
      width: 28,
    },
    {
      group: 'Estado',
      header: 'Último estado',
      value: (p) => PROVISIONAL_ACCESS_STATUS_LABELS[p.latestStatus],
      width: 20,
      tone: (p) => statusTone(p.latestStatus),
    },
  ]
}

export function reincidenceColumns(): ExportColumn<PersonSummary>[] {
  return [...reincidenceSummaryColumns(), ...reincidenceHistoryColumns()]
}

function statusTone(status: string): ExportTone | undefined {
  if (status === 'delivered') return 'success'
  if (status === 'pending_delivery') return 'warning'
  if (status === 'in_process') return 'info'
  if (status === 'blocked') return 'danger'
  return undefined
}

function detailPersonColumns(): ExportColumn<ProvisionalEntryDto>[] {
  return [
    {
      group: 'Persona',
      header: 'Nombre',
      value: (e) => e.personName,
      width: 32,
    },
    {
      group: 'Persona',
      header: '# empleado',
      value: (e) => e.employeeNumber ?? '—',
      width: 14,
    },
    {
      group: 'Persona',
      header: 'Unidad',
      value: (e) => e.organizationalUnitName,
      width: 26,
    },
    {
      group: 'Ubicación',
      header: 'Edificio',
      value: (e) => e.buildingName,
      width: 20,
    },
    {
      group: 'Ubicación',
      header: 'Piso',
      value: (e) => e.floorName ?? '—',
      width: 16,
    },
    {
      group: 'Ubicación',
      header: 'Medio',
      value: (e) => e.mediaTypeName ?? '—',
      width: 18,
    },
  ]
}

function detailTraceColumns(): ExportColumn<ProvisionalEntryDto>[] {
  return [
    {
      group: 'Motivo',
      header: 'Motivo',
      value: (e) => e.reasonName,
      width: 32,
    },
    {
      group: 'Motivo',
      header: 'Comentarios',
      value: (e) => e.comments ?? '—',
      width: 34,
    },
    {
      group: 'Estado',
      header: 'Estado al registrar',
      value: (e) => PROVISIONAL_ACCESS_STATUS_LABELS[e.statusAtRegistration],
      width: 20,
      tone: (e) => statusTone(e.statusAtRegistration),
    },
    {
      group: 'Estado',
      header: 'Pase temporal',
      value: (e) => (e.passId ? 'Sí' : 'No'),
      width: 14,
    },
    {
      group: 'Control',
      header: 'Fecha / hora',
      value: (e) => new Date(e.recordedAt),
      numFmt: 'dd/mm/yyyy hh:mm',
      width: 18,
    },
    {
      group: 'Control',
      header: 'Registrado por',
      value: (e) => e.recordedByName,
      width: 26,
    },
  ]
}

export function detailColumns(): ExportColumn<ProvisionalEntryDto>[] {
  return [...detailPersonColumns(), ...detailTraceColumns()]
}
