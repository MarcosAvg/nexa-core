import { apiFetch, apiFetchBlob } from '@/lib/api-client'
import {
  responsivaResultSchema,
  signedDocumentsPageSchema,
  templateSchema,
  templatesResponseSchema,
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
}): Promise<Template> {
  const data = await apiFetch<unknown>('/api/document-templates', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return templateSchema.parse(data)
}

export async function updateTemplate(
  id: string,
  input: { name: string; content: string; isActive: boolean },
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
