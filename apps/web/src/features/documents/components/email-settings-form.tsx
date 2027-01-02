import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FormSection } from '@/components/shared/form-section'
import {
  QR_EMAIL_PLACEHOLDERS,
  RESPONSIVA_EMAIL_PLACEHOLDERS,
} from '@/lib/email-templates'
import { useSaveSettings } from '../hooks/use-save-settings'
import type { InstanceSettings } from '../schemas'
import {
  EmailTemplateFields,
  type EmailTemplateFormValues,
} from './email-template-fields'
import { SettingsFormActions } from './settings-form-actions'

export type EmailSettingsKind = 'qr' | 'responsiva'

const emailSchema = z.object({
  subject: z.string().trim().min(1, 'Requerido').max(300),
  body: z.string().trim().min(1, 'Requerido').max(10_000),
})

function configFor(kind: EmailSettingsKind) {
  if (kind === 'qr') {
    return {
      title: 'Correo de pase',
      description:
        'Se usa para preparar el mensaje con mailto: al compartir un pase temporal; puedes ajustar asunto y cuerpo con marcadores.',
      subjectLabel: 'Asunto del pase',
      bodyLabel: 'Cuerpo del pase',
      idPrefix: 'settings-qr',
      placeholders: QR_EMAIL_PLACEHOLDERS,
      successMessage: 'Plantilla de correo de pase guardada',
    }
  }
  return {
    title: 'Correo de responsiva',
    description:
      'Se usa para preparar el mensaje con mailto: al enviar una responsiva; puedes ajustar asunto y cuerpo con marcadores.',
    subjectLabel: 'Asunto de responsiva',
    bodyLabel: 'Cuerpo de responsiva',
    idPrefix: 'settings-responsiva',
    placeholders: RESPONSIVA_EMAIL_PLACEHOLDERS,
    successMessage: 'Plantilla de correo de responsiva guardada',
  }
}

function initialValues(
  settings: InstanceSettings,
  kind: EmailSettingsKind,
): EmailTemplateFormValues {
  return kind === 'qr'
    ? { subject: settings.qrEmailSubject, body: settings.qrEmailBody }
    : {
        subject: settings.responsivaEmailSubject,
        body: settings.responsivaEmailBody,
      }
}

function payloadFor(
  values: EmailTemplateFormValues,
  kind: EmailSettingsKind,
): Partial<InstanceSettings> {
  const subject = values.subject.trim()
  const body = values.body.trim()
  return kind === 'qr'
    ? { qrEmailSubject: subject, qrEmailBody: body }
    : { responsivaEmailSubject: subject, responsivaEmailBody: body }
}

export function EmailSettingsForm({
  kind,
  settings,
  canManage,
}: {
  kind: EmailSettingsKind
  settings: InstanceSettings
  canManage: boolean
}) {
  const config = configFor(kind)
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EmailTemplateFormValues>({
    resolver: zodResolver(emailSchema),
    defaultValues: initialValues(settings, kind),
  })
  const mutation = useSaveSettings(config.successMessage)
  return (
    <FormSection title={config.title} description={config.description}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={handleSubmit((values) =>
          mutation.mutate(payloadFor(values, kind)),
        )}
      >
        <EmailTemplateFields
          idPrefix={config.idPrefix}
          subjectLabel={config.subjectLabel}
          bodyLabel={config.bodyLabel}
          placeholders={config.placeholders}
          register={register}
          errors={errors}
          disabled={!canManage}
        />
        {mutation.error ? <ErrorAlert error={mutation.error} /> : null}
        <SettingsFormActions
          canManage={canManage}
          isPending={mutation.isPending}
        />
      </form>
    </FormSection>
  )
}
