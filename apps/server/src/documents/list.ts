import { sql, type SQL } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import {
  loadScope,
  locationScopeCondition,
  organizationalScopeCondition,
  type Scope,
} from '../authorization/scope.js'
import type { Database } from '../db/client.js'
import { offsetOf, pageResult, type PageResult } from '../http/pagination.js'
import { toIsoTimestamp } from '../http/time.js'
import type { SignedDocumentsQuery } from './schemas.js'

export type SignedDocumentSummaryDto = {
  id: string
  personId: string
  accessMediaId: string
  assignmentId: string
  kind: string
  templateId: string | null
  templateVersion: number | null
  content: Record<string, unknown>
  signedAt: string
  recordedBy: string
  createdAt: string
}

type DocumentRow = {
  id: string
  person_id: string
  access_media_id: string
  assignment_id: string
  kind: string
  template_id: string | null
  template_version: number | null
  content: Record<string, unknown>
  signed_at: Date
  recorded_by: string
  created_at: Date
}

function toDto(row: DocumentRow): SignedDocumentSummaryDto {
  return {
    id: row.id,
    personId: row.person_id,
    accessMediaId: row.access_media_id,
    assignmentId: row.assignment_id,
    kind: row.kind,
    templateId: row.template_id,
    templateVersion: row.template_version,
    content: row.content,
    signedAt: toIsoTimestamp(row.signed_at),
    recordedBy: row.recorded_by,
    createdAt: toIsoTimestamp(row.created_at),
  }
}

function scopeCondition(scope: Scope): SQL {
  return sql`(
    ${locationScopeCondition(scope, sql`p.building_node_id`)}
    or ${locationScopeCondition(scope, sql`p.base_floor_node_id`)}
    or ${organizationalScopeCondition(scope, sql`p.organizational_unit_id`)}
    or exists (
      select 1 from public.media_type_access_nodes mp
      join public.access_media am on am.media_type_id = mp.media_type_id
      where am.id = sd.access_media_id
        and ${locationScopeCondition(scope, sql`mp.location_node_id`)}
    )
  )`
}

function documentConditions(scope: Scope, query: SignedDocumentsQuery): SQL {
  const conditions: SQL[] = [scopeCondition(scope)]
  if (query.personId) conditions.push(sql`sd.person_id = ${query.personId}`)
  if (query.mediaId) {
    conditions.push(sql`sd.access_media_id = ${query.mediaId}`)
  }
  if (query.assignmentId) {
    conditions.push(sql`sd.assignment_id = ${query.assignmentId}`)
  }
  return sql.join(conditions, sql` and `)
}

const FROM = sql`
  from public.signed_documents sd
  join public.personnel p on p.id = sd.person_id
`

export async function listSignedDocuments(
  db: Database,
  actor: Actor,
  query: SignedDocumentsQuery,
): Promise<PageResult<SignedDocumentSummaryDto>> {
  const scope = await loadScope(db, actor)
  const where = documentConditions(scope, query)
  const rows = await db.execute(sql`
    select sd.id, sd.person_id, sd.access_media_id, sd.assignment_id,
      sd.kind, sd.template_id, sd.template_version, sd.content,
      sd.signed_at, sd.recorded_by, sd.created_at
    ${FROM}
    where ${where}
    order by sd.signed_at desc, sd.created_at desc, sd.id
    limit ${query.pageSize} offset ${offsetOf(query.page, query.pageSize)}
  `)
  const count = await db.execute(sql`
    select count(*)::int as total ${FROM} where ${where}
  `)
  const total = (count.rows[0] as { total: number } | undefined)?.total ?? 0
  return pageResult((rows.rows as DocumentRow[]).map(toDto), total, query)
}
