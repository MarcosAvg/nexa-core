import { apiFetch } from '@/lib/api-client'
import {
  templateSchema,
  templatesResponseSchema,
  type Template,
} from '../schemas'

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
