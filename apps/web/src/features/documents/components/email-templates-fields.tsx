import type { FieldErrors, UseFormRegister } from 'react-hook-form'

import { FormField } from '@/components/shared/form-field'
import { Textarea } from '@/components/ui/textarea'
import {
  QR_EMAIL_PLACEHOLDERS,
  RESPONSIVA_EMAIL_PLACEHOLDERS,
} from '@/lib/email-templates'

export type EmailTemplateFormValues = {
  qrEmailSubject: string
  qrEmailBody: string
  responsivaEmailSubject: string
  responsivaEmailBody: string
}

function EmailBodyField({
  id,
  label,
  hint,
  name,
  register,
  error,
  disabled,
}: {
  id: string
  label: string
  hint: string
  name: 'qrEmailBody' | 'responsivaEmailBody'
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
        {...register(name)}
      />
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  )
}

export function EmailTemplatesFields({
  register,
  errors,
  disabled,
}: {
  register: UseFormRegister<EmailTemplateFormValues>
  errors: FieldErrors<EmailTemplateFormValues>
  disabled: boolean
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="settings-qr-subject"
          label="Asunto del pase"
          error={errors.qrEmailSubject?.message}
          disabled={disabled}
          {...register('qrEmailSubject')}
        />
        <FormField
          id="settings-responsiva-subject"
          label="Asunto de responsiva"
          error={errors.responsivaEmailSubject?.message}
          disabled={disabled}
          {...register('responsivaEmailSubject')}
        />
      </div>
      <EmailBodyField
        id="settings-qr-body"
        label="Cuerpo del pase"
        name="qrEmailBody"
        register={register}
        error={errors.qrEmailBody?.message}
        disabled={disabled}
        hint={`Marcadores: ${QR_EMAIL_PLACEHOLDERS.join(', ')}`}
      />
      <EmailBodyField
        id="settings-responsiva-body"
        label="Cuerpo de responsiva"
        name="responsivaEmailBody"
        register={register}
        error={errors.responsivaEmailBody?.message}
        disabled={disabled}
        hint={`Marcadores: ${RESPONSIVA_EMAIL_PLACEHOLDERS.join(', ')}`}
      />
    </div>
  )
}
