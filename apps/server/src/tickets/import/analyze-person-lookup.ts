import { AppError } from '../../http/errors.js'
import { getPersonnel, type PersonnelDto } from '../../personnel/service.js'
import { issue, rowKey, type AnalyzeContext } from './analyze-shared.js'
import type { ImportIssue, ImportPersonCandidate } from './dto.js'
import type { ParsedImportRow } from './parser.js'
import { findPersonCandidates } from './resolve.js'

export type PersonResolution =
  | {
      status: 'resolved'
      person: PersonnelDto
      candidates: ImportPersonCandidate[]
    }
  | { status: 'needs_resolution'; candidates: ImportPersonCandidate[] }
  | { status: 'error'; issues: ImportIssue[] }

async function loadPerson(
  ctx: AnalyzeContext,
  personId: string,
): Promise<PersonnelDto | ImportIssue> {
  try {
    return await getPersonnel(ctx.db, ctx.actor, personId)
  } catch (error) {
    if (!(error instanceof AppError)) throw error
    const notFound = error.statusCode === 404
    return issue(
      notFound ? 'person_not_found' : error.code,
      'error',
      notFound ? 'Persona no encontrada' : error.message,
    )
  }
}

async function resolvedById(
  ctx: AnalyzeContext,
  personId: string,
  candidates: ImportPersonCandidate[],
): Promise<PersonResolution> {
  const person = await loadPerson(ctx, personId)
  if ('severity' in person) return { status: 'error', issues: [person] }
  return { status: 'resolved', person, candidates }
}

async function lookupCandidates(
  ctx: AnalyzeContext,
  row: ParsedImportRow,
): Promise<ImportPersonCandidate[]> {
  const fields = row.fields
  return findPersonCandidates(ctx.db, ctx.actor, {
    lastName: fields.lookupLastName ?? '',
    firstName: fields.lookupFirstName ?? '',
    employeeNumber: (fields.lookupEmployeeNumber ?? '').trim() || undefined,
    email: (fields.lookupEmail ?? '').trim() || undefined,
  })
}

async function resolveByCandidates(
  ctx: AnalyzeContext,
  candidates: ImportPersonCandidate[],
): Promise<PersonResolution> {
  if (candidates.length === 0) {
    return {
      status: 'error',
      issues: [issue('person_not_found', 'error', 'Persona no encontrada')],
    }
  }
  if (candidates.length > 1) {
    return { status: 'needs_resolution', candidates }
  }
  const candidate = candidates[0]
  if (!candidate) {
    return {
      status: 'error',
      issues: [issue('person_not_found', 'error', 'Persona no encontrada')],
    }
  }
  return resolvedById(ctx, candidate.id, candidates)
}

export async function resolvePersonForRow(
  ctx: AnalyzeContext,
  row: ParsedImportRow,
): Promise<PersonResolution> {
  const candidates = await lookupCandidates(ctx, row)
  const decision =
    ctx.decisions[rowKey(row.sheet, row.rowNumber)]?.targetPersonId
  if (!decision) return resolveByCandidates(ctx, candidates)
  if (!candidates.some((candidate) => candidate.id === decision)) {
    return {
      status: 'error',
      issues: [
        issue(
          'invalid_decision',
          'error',
          'La persona seleccionada no corresponde a las coincidencias de la fila',
        ),
      ],
    }
  }
  return resolvedById(ctx, decision, candidates)
}
