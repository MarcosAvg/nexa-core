import type { Actor } from '../auth/authorization.js'
import { loadScope } from '../authorization/scope.js'
import type { Database } from '../db/client.js'
import type { FileStore } from '../files/store.js'
import { AppError } from '../http/errors.js'
import { requireDeliverable, type AssignmentRow } from './assignment-access.js'
import { loadResponsivaValues, resolveResponsivaValues } from './context.js'
import { renderLegalText } from './encoding.js'
import { renderResponsivaPdf } from './pdf.js'
import type { PreviewResponsivaInput } from './schemas.js'
import { loadTemplateBackground } from './template-background.js'
import { getTemplate, type TemplateDto } from './templates.js'

export const RESPONSIVA_TITLE = 'CARTA RESPONSIVA DE ENTREGA DE ACCESO'

export type PreparedResponsiva = {
  assignment: AssignmentRow
  template: TemplateDto
  values: Record<string, string>
  signerName: string
  legalSnapshot: string
  background?: { buffer: Buffer; extension: 'png' | 'jpg' }
}

export async function prepareResponsiva(
  db: Database,
  files: FileStore | undefined,
  assignment: AssignmentRow,
  input: {
    templateId: string
    content: Record<string, string>
    signedAt?: string
  },
): Promise<PreparedResponsiva> {
  const template = await getTemplate(db, input.templateId)
  if (!template.isActive) {
    throw new AppError(422, 'invalid_template', 'La plantilla está inactiva')
  }
  const automatic = await loadResponsivaValues(db, assignment, input.signedAt)
  const values = resolveResponsivaValues(
    template.content,
    automatic,
    input.content,
  )
  let background: PreparedResponsiva['background']
  if (template.hasBackground && files) {
    const loaded = await loadTemplateBackground(db, template.id, files)
    background = {
      buffer: loaded.buffer,
      extension: loaded.extension === 'jpg' ? 'jpg' : 'png',
    }
  }
  return {
    assignment,
    template,
    values,
    signerName: automatic.nombre ?? '',
    legalSnapshot: renderLegalText(template.content, values),
    background,
  }
}

export async function buildResponsivaPdf(
  prepared: PreparedResponsiva,
  signaturePng?: Buffer,
): Promise<Buffer> {
  const { values } = prepared
  const placeAndDate = values.ciudad
    ? `${values.ciudad} a ${values.fecha}`
    : (values.fecha ?? '')
  return renderResponsivaPdf({
    title: RESPONSIVA_TITLE,
    placeAndDate,
    paragraphs: prepared.legalSnapshot.split(/\n\s*\n/),
    signaturePng,
    signerName: prepared.signerName,
    background: prepared.background,
  })
}

type PreviewContext = {
  db: Database
  files?: FileStore
  actor: Actor
  assignmentId: string
  input: PreviewResponsivaInput
}

export async function previewResponsiva({
  db,
  files,
  actor,
  assignmentId,
  input,
}: PreviewContext): Promise<Buffer> {
  const scope = await loadScope(db, actor)
  const assignment = await requireDeliverable(db, scope, assignmentId)
  const prepared = await prepareResponsiva(db, files, assignment, input)
  return buildResponsivaPdf(prepared)
}
