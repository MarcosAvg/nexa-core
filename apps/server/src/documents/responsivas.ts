import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import {
  loadScope,
  mediaInScope,
  personnelInScope,
} from '../authorization/scope.js'
import type { Database, Executor } from '../db/client.js'
import type { FileStore, StoredFile } from '../files/store.js'
import { AppError } from '../http/errors.js'
import { toIsoTimestamp } from '../http/time.js'
import { notifyScopeManagers } from '../notifications/emit.js'
import { requireDeliverable, type AssignmentRow } from './assignment-access.js'
import { decodePdf, decodeSignature, renderLegalText } from './encoding.js'
import { renderResponsivaPdf } from './pdf.js'
import type {
  GeneratedResponsivaInput,
  UploadedResponsivaInput,
} from './schemas.js'
import { getTemplate } from './templates.js'

type SignedDocumentRow = {
  id: string
  person_id: string
  access_media_id: string
  assignment_id: string
  kind: string
  file_path: string
  signed_at: Date
  created_at: Date
  building_node_id: string
  base_floor_node_id: string
  organizational_unit_id: string
  type_access_nodes: string[] | null
}

export type SignedDocumentDto = {
  id: string
  personId: string
  accessMediaId: string
  assignmentId: string
  kind: string
  signedAt: string
  createdAt: string
}

type DocumentData = {
  kind: 'generated' | 'uploaded'
  templateId: string | null
  templateVersion: number | null
  content: Record<string, unknown>
  legalSnapshot: string | null
  signedAt: string | null
}

type DeliverInput = {
  actor: Actor
  assignment: AssignmentRow
  stored: StoredFile
  document: DocumentData
}

async function createDocumentRecord(
  tx: Executor,
  input: DeliverInput,
): Promise<string> {
  const { actor, assignment, stored, document } = input
  const created = await tx.execute(sql`
    insert into public.signed_documents (
      person_id, access_media_id, assignment_id, kind, template_id,
      template_version, content, legal_snapshot, file_path, file_sha256,
      signed_at, recorded_by
    ) values (
      ${assignment.person_id},
      ${assignment.media_id},
      ${assignment.assignment_id},
      ${document.kind},
      ${document.templateId},
      ${document.templateVersion},
      ${JSON.stringify(document.content)}::jsonb,
      ${document.legalSnapshot},
      ${stored.path},
      ${stored.sha256},
      coalesce(${document.signedAt}::timestamptz, now()),
      ${actor.id}
    ) returning id
  `)
  const documentId = (created.rows[0] as { id: string }).id
  await tx.execute(sql`
    update public.media_assignments
    set delivered_at = coalesce(delivered_at, now())
    where id = ${assignment.assignment_id}
  `)
  await tx.execute(sql`
    update public.access_media set status = 'delivered'
    where id = ${assignment.media_id}
  `)
  const action = await tx.execute(sql`
    insert into public.inventory_actions (
      action_type, actor_id, target_media_id, payload
    ) values (
      'delivery', ${actor.id}, ${assignment.media_id},
      ${JSON.stringify({ assignmentId: assignment.assignment_id, signedDocumentId: documentId })}::jsonb
    ) returning id
  `)
  const actionId = (action.rows[0] as { id: string }).id
  await recordAudit(tx, {
    actorId: actor.id,
    entityType: 'signed_document',
    entityId: documentId,
    action: 'created',
    data: {
      assignmentId: assignment.assignment_id,
      kind: document.kind,
      fileSha256: stored.sha256,
    },
    inventoryActionId: actionId,
  })
  return documentId
}

async function notifyResponsiva(
  tx: Executor,
  input: {
    actor: Actor
    assignment: AssignmentRow
    documentId: string
  },
): Promise<void> {
  const { actor, assignment, documentId } = input
  const target = {
    buildingNodeId: assignment.building_node_id,
    baseFloorNodeId: assignment.base_floor_node_id,
    organizationalUnitId: assignment.organizational_unit_id,
  }
  await notifyScopeManagers(tx, {
    actorId: actor.id,
    capability: 'media.manage',
    eventType: 'responsiva.registered',
    resourceType: 'signed_document',
    resourceId: documentId,
    matches: (scope) =>
      mediaInScope(scope, assignment.type_access_nodes ?? []) ||
      personnelInScope(scope, target),
  })
}

async function loadDocumentDto(
  tx: Executor,
  documentId: string,
): Promise<SignedDocumentDto> {
  const loaded = await tx.execute(sql`
    select id, person_id, access_media_id, assignment_id, kind, signed_at, created_at
    from public.signed_documents where id = ${documentId}
  `)
  const row = loaded.rows[0] as SignedDocumentRow | undefined
  if (!row) throw new Error('Signed document could not be loaded')
  return {
    id: row.id,
    personId: row.person_id,
    accessMediaId: row.access_media_id,
    assignmentId: row.assignment_id,
    kind: row.kind,
    signedAt: toIsoTimestamp(row.signed_at),
    createdAt: toIsoTimestamp(row.created_at),
  }
}

async function deliverDocument(
  db: Database,
  files: FileStore,
  input: DeliverInput,
): Promise<SignedDocumentDto> {
  try {
    return await db.transaction(async (tx) => {
      const documentId = await createDocumentRecord(tx, input)
      await notifyResponsiva(tx, {
        actor: input.actor,
        assignment: input.assignment,
        documentId,
      })
      return loadDocumentDto(tx, documentId)
    })
  } catch (error) {
    await files.remove(input.stored.path)
    throw error
  }
}

type GeneratedContext = {
  db: Database
  files: FileStore
  actor: Actor
  assignmentId: string
  input: GeneratedResponsivaInput
}

export async function createGeneratedResponsiva({
  db,
  files,
  actor,
  assignmentId,
  input,
}: GeneratedContext): Promise<SignedDocumentDto> {
  const scope = await loadScope(db, actor)
  const assignment = await requireDeliverable(db, scope, assignmentId)
  const template = await getTemplate(db, input.templateId)
  if (!template.isActive) {
    throw new AppError(422, 'invalid_template', 'La plantilla está inactiva')
  }
  const signature = decodeSignature(input.signaturePngBase64)
  const legalSnapshot = renderLegalText(template.content, input.content)
  const pdf = await renderResponsivaPdf({
    title: template.name,
    legalText: legalSnapshot,
    fields: Object.entries(input.content).map(([label, value]) => ({
      label,
      value,
    })),
    signaturePng: signature,
  })
  const stored = await files.put('responsivas', pdf, 'pdf')
  return deliverDocument(db, files, {
    actor,
    assignment,
    stored,
    document: {
      kind: 'generated',
      templateId: template.id,
      templateVersion: template.version,
      content: input.content,
      legalSnapshot,
      signedAt: input.signedAt ?? null,
    },
  })
}

type UploadedContext = {
  db: Database
  files: FileStore
  actor: Actor
  assignmentId: string
  input: UploadedResponsivaInput
}

export async function createUploadedResponsiva({
  db,
  files,
  actor,
  assignmentId,
  input,
}: UploadedContext): Promise<SignedDocumentDto> {
  const scope = await loadScope(db, actor)
  const assignment = await requireDeliverable(db, scope, assignmentId)
  const pdf = decodePdf(input.contentBase64)
  const stored = await files.put('responsivas', pdf, 'pdf')
  return deliverDocument(db, files, {
    actor,
    assignment,
    stored,
    document: {
      kind: 'uploaded',
      templateId: null,
      templateVersion: null,
      content: { fileName: input.fileName },
      legalSnapshot: null,
      signedAt: input.signedAt ?? null,
    },
  })
}

export async function getSignedDocumentFile(
  db: Database,
  files: FileStore,
  actor: Actor,
  id: string,
): Promise<{ buffer: Buffer; fileName: string }> {
  const result = await db.execute(sql`
    select sd.id, sd.file_path, sd.access_media_id, sd.person_id,
      p.building_node_id, p.base_floor_node_id, p.organizational_unit_id,
      (
        select array_agg(a.location_node_id)
        from public.media_type_access_nodes a
        join public.access_media am on am.media_type_id = a.media_type_id
        where am.id = sd.access_media_id
      ) as type_access_nodes
    from public.signed_documents sd
    join public.personnel p on p.id = sd.person_id
    where sd.id = ${id}
    limit 1
  `)
  const row = result.rows[0] as SignedDocumentRow | undefined
  if (!row) throw new AppError(404, 'not_found', 'Documento no encontrado')
  const scope = await loadScope(db, actor)
  const inScope =
    mediaInScope(scope, row.type_access_nodes ?? []) ||
    personnelInScope(scope, {
      buildingNodeId: row.building_node_id,
      baseFloorNodeId: row.base_floor_node_id,
      organizationalUnitId: row.organizational_unit_id,
    })
  if (!inScope) throw new AppError(404, 'not_found', 'Documento no encontrado')
  return {
    buffer: await files.get(row.file_path),
    fileName: `responsiva-${row.id}.pdf`,
  }
}
