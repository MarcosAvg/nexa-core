import type { FieldErrors, UseFormRegister } from 'react-hook-form'

import { FormField } from '@/components/shared/form-field'
import { Textarea } from '@/components/ui/textarea'

export type EmailTemplateFormValues = {
  subject: string
  body: string
}

function EmailBodyField({
  id,
  label,
  hint,
  register,
  error,
  disabled,
}: {
  id: string
  label: string
  hint: string
  register: UseFormRegister<EmailTemplateFormValues>
  error?: string
  disabled: boolean
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <Textarea
        id={id}
        rows={4}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        {...register('body')}
      />
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  )
}

export function EmailTemplateFields({
  idPrefix,
  subjectLabel,
  bodyLabel,
  placeholders,
  register,
  errors,
  disabled,
}: {
  idPrefix: string
  subjectLabel: string
  bodyLabel: string
  placeholders: readonly string[]
  register: UseFormRegister<EmailTemplateFormValues>
  errors: FieldErrors<EmailTemplateFormValues>
  disabled: boolean
}) {
  return (
    <div className="flex flex-col gap-4">
      <FormField
        id={`${idPrefix}-subject`}
        label={subjectLabel}
        error={errors.subject?.message}
        disabled={disabled}
        {...register('subject')}
      />
      <EmailBodyField
        id={`${idPrefix}-body`}
        label={bodyLabel}
        register={register}
        error={errors.body?.message}
        disabled={disabled}
        hint={`Marcadores: ${placeholders.join(', ')}`}
      />
    </div>
  )
}
