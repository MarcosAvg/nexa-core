import { apiFetch, apiFetchBlob } from '@/lib/api-client'
import {
  instanceSettingsSchema,
  mailTemplateSettingsSchema,
  responsivaResultSchema,
  signedDocumentsPageSchema,
  templateSchema,
  templatesResponseSchema,
  type InstanceSettings,
  type MailTemplateSettings,
  type SignedDocument,
  type Template,
} from '../schemas'
import type { z } from 'zod'

export async function fetchTemplates(): Promise<Template[]> {
  const data = await apiFetch<unknown>('/api/document-templates')
  return templatesResponseSchema.parse(data).items
}

export async function createTemplate(input: {
  name: string
  content: string
  mediaTypeId?: string | null
}): Promise<Template> {
  const data = await apiFetch<unknown>('/api/document-templates', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return templateSchema.parse(data)
}

export async function updateTemplate(
  id: string,
  input: {
    name: string
    content: string
    mediaTypeId: string | null
    isActive: boolean
  },
): Promise<Template> {
  const data = await apiFetch<unknown>(`/api/document-templates/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
  return templateSchema.parse(data)
}

export async function deleteTemplate(id: string): Promise<void> {
  await apiFetch<void>(`/api/document-templates/${id}`, { method: 'DELETE' })
}

export async function reorderTemplates(ids: string[]): Promise<void> {
  await apiFetch<void>('/api/document-templates/order', {
    method: 'PATCH',
    body: JSON.stringify({ ids }),
  })
}

export async function uploadTemplateBackground(
  id: string,
  imageBase64: string,
): Promise<Template> {
  const data = await apiFetch<unknown>(
    `/api/document-templates/${id}/background`,
    {
      method: 'PUT',
      body: JSON.stringify({ imageBase64 }),
    },
  )
  return templateSchema.parse(data)
}

export async function removeTemplateBackground(id: string): Promise<Template> {
  const data = await apiFetch<unknown>(
    `/api/document-templates/${id}/background`,
    { method: 'DELETE' },
  )
  return templateSchema.parse(data)
}

export function templateBackgroundUrl(id: string, version = 0): string {
  return `/api/document-templates/${id}/background?v=${version}`
}

export async function createGeneratedResponsiva(
  assignmentId: string,
  input: {
    templateId: string
    content: Record<string, string>
    signaturePngBase64: string
  },
): Promise<z.infer<typeof responsivaResultSchema>> {
  const data = await apiFetch<unknown>(
    `/api/assignments/${assignmentId}/responsivas/generated`,
    { method: 'POST', body: JSON.stringify(input) },
  )
  return responsivaResultSchema.parse(data)
}

export async function createResponsivaPreview(
  assignmentId: string,
  input: { templateId: string; content: Record<string, string> },
): Promise<Blob> {
  return apiFetchBlob(`/api/assignments/${assignmentId}/responsivas/preview`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function fetchInstanceSettings(): Promise<InstanceSettings> {
  const data = await apiFetch<unknown>('/api/instance-settings')
  return instanceSettingsSchema.parse(data)
}

export async function fetchMailTemplates(): Promise<MailTemplateSettings> {
  const data = await apiFetch<unknown>('/api/mail-templates')
  return mailTemplateSettingsSchema.parse(data)
}

export async function updateInstanceSettings(
  input: Partial<InstanceSettings>,
): Promise<InstanceSettings> {
  const data = await apiFetch<unknown>('/api/instance-settings', {
    method: 'PUT',
    body: JSON.stringify(input),
  })
  return instanceSettingsSchema.parse(data)
}

export async function createUploadedResponsiva(
  assignmentId: string,
  input: { fileName: string; contentBase64: string },
): Promise<z.infer<typeof responsivaResultSchema>> {
  const data = await apiFetch<unknown>(
    `/api/assignments/${assignmentId}/responsivas/uploaded`,
    { method: 'POST', body: JSON.stringify(input) },
  )
  return responsivaResultSchema.parse(data)
}

export async function fetchSignedDocuments(params: {
  mediaId?: string
  personId?: string
  page?: number
}): Promise<SignedDocument[]> {
  const query = new URLSearchParams({
    page: String(params.page ?? 1),
    pageSize: '100',
  })
  if (params.mediaId) query.set('mediaId', params.mediaId)
  if (params.personId) query.set('personId', params.personId)
  const data = await apiFetch<unknown>(
    `/api/signed-documents?${query.toString()}`,
  )
  return signedDocumentsPageSchema.parse(data).items
}

export async function downloadSignedDocument(id: string): Promise<Blob> {
  return apiFetchBlob(`/api/signed-documents/${id}/file`)
}

export async function savePersonEmail(
  personId: string,
  email: string,
): Promise<string> {
  const data = await apiFetch<{ id: string; email: string }>(
    `/api/personnel/${personId}/email`,
    { method: 'PATCH', body: JSON.stringify({ email }) },
  )
  return data.email
}
