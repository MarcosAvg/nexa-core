import type { ImportSheet } from './contract.js'
import type { RequesterOption } from './requesters.js'

type ImportRowStatus = 'ready' | 'warning' | 'needs_resolution' | 'error'

export type ImportIssue = {
  code: string
  severity: 'warning' | 'error'
  message: string
}

export type ImportPersonCandidate = {
  id: string
  fullName: string
  employeeNumber: string | null
  email: string | null
  unitName: string | null
  buildingName: string | null
  administrativeStatus: string
}

export type ImportRowDto = {
  key: string
  sheet: ImportSheet
  rowNumber: number
  status: ImportRowStatus
  summary: string
  issues: ImportIssue[]
  candidates: ImportPersonCandidate[]
  details: {
    entries: Array<{ label: string; value: string }>
    changes?: Array<{ label: string; current: string; next: string }>
    accessChanges?: Array<{ label: string; added: string[]; removed: string[] }>
  }
  duplicateTickets: Array<{ id: string; status: string; createdAt: string }>
}

export type ImportPreviewDto = {
  rows: ImportRowDto[]
  requesters: RequesterOption[]
}

type ImportDecision = { targetPersonId?: string }
export type ImportDecisions = Record<string, ImportDecision>

export type ImportCommitRowResult = {
  key: string
  sheet: ImportSheet
  rowNumber: number
  status: 'created' | 'failed'
  ticketId?: string
  message?: string
  duplicates?: Array<{ id: string; status: string; createdAt: string }>
}

export type ImportCommitResult = {
  created: number
  failed: number
  rows: ImportCommitRowResult[]
}
