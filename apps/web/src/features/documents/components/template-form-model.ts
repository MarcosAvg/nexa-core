import { z } from 'zod'

import { createTemplate, updateTemplate } from '../api/documents-api'
import type { Template } from '../schemas'

export const templateFormSchema = z
  .object({
    name: z.string().trim().min(1, 'Ingresa el nombre').max(160),
    mediaTypeId: z.string(),
    paragraphs: z
      .array(z.object({ text: z.string().max(20_000) }))
      .min(1, 'Agrega al menos un párrafo'),
    isActive: z.boolean(),
  })
  .refine(
    (values) => values.paragraphs.some((item) => item.text.trim().length > 0),
    {
      message: 'Agrega al menos un párrafo de contenido',
      path: ['paragraphs'],
    },
  )

export type TemplateFormValues = z.infer<typeof templateFormSchema>

export function initialValues(item: Template | null): TemplateFormValues {
  const paragraphs = item
    ? item.content.split(/\n\s*\n/).map((text) => ({ text }))
    : [{ text: '' }]
  return {
    name: item?.name ?? '',
    mediaTypeId: item?.mediaTypeId ?? '',
    paragraphs: paragraphs.length > 0 ? paragraphs : [{ text: '' }],
    isActive: item?.isActive ?? true,
  }
}

export function formTitle(item: Template | null): string {
  return item ? 'Editar plantilla' : 'Nueva plantilla'
}

export function saveTemplate(
  item: Template | null,
  values: TemplateFormValues,
) {
  const content = values.paragraphs
    .map((paragraph) => paragraph.text.trim())
    .filter(Boolean)
    .join('\n\n')
  const payload = {
    name: values.name,
    content,
    mediaTypeId: values.mediaTypeId || null,
  }
  return item
    ? updateTemplate(item.id, { ...payload, isActive: values.isActive })
    : createTemplate(payload)
}
