import { sql, type SQL } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import {
  loadScope,
  mediaScopeCondition,
  personnelScopeCondition,
  type Scope,
} from '../authorization/scope.js'
import type { Database } from '../db/client.js'
import { offsetOf, pageResult, type PageResult } from '../http/pagination.js'
import { toIsoTimestamp } from '../http/time.js'
import { buildResponsivaFileName } from './filename.js'
import type { SignedDocumentsQuery } from './schemas.js'

export type SignedDocumentSummaryDto = {
  id: string
  personId: string
  personName: string
  personEmail: string | null
  employeeNumber: string | null
  organizationalUnitName: string
  mediaTypeName: string
  mediaIdentifier: string | null
  accessMediaId: string
  assignmentId: string
  kind: string
  templateId: string | null
  templateVersion: number | null
  content: Record<string, unknown>
  fileName: string
  signedAt: string
  recordedBy: string
  createdAt: string
}

export type SignedDocumentRow = {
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
  first_name: string
  last_name: string
  email: string | null
  employee_number: string | null
  organizational_unit_name: string
  media_identifier: string | null
  media_type_name: string
}

export function toSignedDocumentDto(
  row: SignedDocumentRow,
): SignedDocumentSummaryDto {
  return {
    id: row.id,
    personId: row.person_id,
    personName: `${row.first_name} ${row.last_name}`,
    personEmail: row.email,
    employeeNumber: row.employee_number,
    organizationalUnitName: row.organizational_unit_name,
    mediaTypeName: row.media_type_name,
    mediaIdentifier: row.media_identifier,
    accessMediaId: row.access_media_id,
    assignmentId: row.assignment_id,
    kind: row.kind,
    templateId: row.template_id,
    templateVersion: row.template_version,
    content: row.content,
    fileName: buildResponsivaFileName({
      mediaTypeName: row.media_type_name,
      lastName: row.last_name,
      firstName: row.first_name,
      organizationalUnitName: row.organizational_unit_name,
      mediaIdentifier: row.media_identifier,
    }),
    signedAt: toIsoTimestamp(row.signed_at),
    recordedBy: row.recorded_by,
    createdAt: toIsoTimestamp(row.created_at),
  }
}

function scopeCondition(scope: Scope): SQL {
  return sql`(
    ${personnelScopeCondition(
      scope,
      sql`p.building_id`,
      sql`p.organizational_unit_id`,
    )}
    or ${mediaScopeCondition(scope, sql`sd.access_media_id`)}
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
  join public.access_media am on am.id = sd.access_media_id
  join public.media_types mt on mt.id = am.media_type_id
  join public.organizational_units ou on ou.id = p.organizational_unit_id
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
      sd.signed_at, sd.recorded_by, sd.created_at,
      p.first_name, p.last_name, p.email, p.employee_number,
      ou.name as organizational_unit_name,
      am.identifier as media_identifier, mt.name as media_type_name
    ${FROM}
    where ${where}
    order by sd.signed_at desc, sd.created_at desc, sd.id
    limit ${query.pageSize} offset ${offsetOf(query.page, query.pageSize)}
  `)
  const count = await db.execute(sql`
    select count(*)::int as total ${FROM} where ${where}
  `)
  const total = (count.rows[0] as { total: number } | undefined)?.total ?? 0
  return pageResult(
    (rows.rows as SignedDocumentRow[]).map(toSignedDocumentDto),
    total,
    query,
  )
}
