import {
  loadScopeForUserId,
  mediaInScope,
  personnelInScope,
  type PersonnelScopeTarget,
  type Scope,
} from '../../authorization/scope.js'
import type { Executor } from '../../db/client.js'
import { AppError } from '../../http/errors.js'
import { loadMediaRow, mediaAssigneeScope } from '../../media/inventory.js'
import {
  loadPersonnelRow,
  personScopeTarget,
} from '../../personnel/repository.js'
import { personnelCreateSchema } from '../../personnel/schemas.js'
import type { TicketCreateInput } from '../schemas.js'
import type { AnalyzedImportRow } from './analyze-shared.js'
import type { RequesterAccount, RequesterOption } from './requesters.js'

type RowScopeTarget =
  | { kind: 'person'; target: PersonnelScopeTarget }
  | {
      kind: 'media'
      accessNodeIds: string[]
      assigned: ReturnType<typeof mediaAssigneeScope>
    }

function creationTarget(input: TicketCreateInput): RowScopeTarget | null {
  const parsed = personnelCreateSchema.safeParse(input.requestData)
  if (!parsed.success) return null
  return {
    kind: 'person',
    target: {
      buildingId: parsed.data.buildingId,
      baseFloorId: parsed.data.baseFloorId,
      organizationalUnitId: parsed.data.organizationalUnitId,
    },
  }
}

async function loadImportScopeTargets(
  db: Executor,
  rows: AnalyzedImportRow[],
): Promise<Map<string, RowScopeTarget>> {
  const targets = new Map<string, RowScopeTarget>()
  const people = new Map<string, RowScopeTarget>()
  const media = new Map<string, RowScopeTarget>()
  for (const row of rows) {
    const input = row.input
    if (!input) continue
    if (input.type === 'creation') {
      const target = creationTarget(input)
      if (target) targets.set(row.dto.key, target)
      continue
    }
    if (input.targetPersonId) {
      let target = people.get(input.targetPersonId)
      if (!target) {
        const person = await loadPersonnelRow(db, input.targetPersonId)
        target = { kind: 'person', target: personScopeTarget(person) }
        people.set(input.targetPersonId, target)
      }
      targets.set(row.dto.key, target)
      continue
    }
    if (input.targetMediaId) {
      let target = media.get(input.targetMediaId)
      if (!target) {
        const item = await loadMediaRow(db, input.targetMediaId)
        target = {
          kind: 'media',
          accessNodeIds: item.type_buildings ?? [],
          assigned: mediaAssigneeScope(item),
        }
        media.set(input.targetMediaId, target)
      }
      targets.set(row.dto.key, target)
    }
  }
  return targets
}

function targetInScope(scope: Scope, target: RowScopeTarget): boolean {
  if (target.kind === 'person') {
    return personnelInScope(scope, target.target)
  }
  return mediaInScope(scope, target.accessNodeIds, target.assigned)
}

export async function withRequesterScope(
  db: Executor,
  accounts: RequesterAccount[],
  rows: AnalyzedImportRow[],
): Promise<RequesterOption[]> {
  const targets = await loadImportScopeTargets(db, rows)
  return Promise.all(
    accounts.map(async (account) => {
      const scope = await loadScopeForUserId(db, account.id)
      const outOfScopeKeys = [...targets.entries()]
        .filter(([, target]) => !targetInScope(scope, target))
        .map(([key]) => key)
      return { ...account, outOfScopeKeys }
    }),
  )
}

export async function assertRequesterScope(input: {
  db: Executor
  requesterId: string
  rows: AnalyzedImportRow[]
  selected: Set<string>
}): Promise<void> {
  const targets = await loadImportScopeTargets(input.db, input.rows)
  const scope = await loadScopeForUserId(input.db, input.requesterId)
  const outOfScope = [...targets.entries()]
    .filter(
      ([key, target]) =>
        input.selected.has(key) && !targetInScope(scope, target),
    )
    .map(([key]) => key.split(':')[1])
  if (outOfScope.length > 0) {
    throw new AppError(
      422,
      'requester_out_of_scope',
      `La cuenta seleccionada no tiene alcance sobre las filas ${outOfScope.join(', ')}`,
    )
  }
}
