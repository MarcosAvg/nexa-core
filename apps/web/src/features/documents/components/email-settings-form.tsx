import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FormSection } from '@/components/shared/form-section'
import { useSaveSettings } from '../hooks/use-save-settings'
import type { InstanceSettings } from '../schemas'
import {
  EmailTemplatesFields,
  type EmailTemplateFormValues,
} from './email-templates-fields'
import { SettingsFormActions } from './settings-form-actions'

const emailSchema = z.object({
  qrEmailSubject: z.string().trim().min(1, 'Requerido').max(300),
  qrEmailBody: z.string().trim().min(1, 'Requerido').max(10_000),
  responsivaEmailSubject: z.string().trim().min(1, 'Requerido').max(300),
  responsivaEmailBody: z.string().trim().min(1, 'Requerido').max(10_000),
})

export function EmailSettingsForm({
  settings,
  canManage,
}: {
  settings: InstanceSettings
  canManage: boolean
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EmailTemplateFormValues>({
    resolver: zodResolver(emailSchema),
    defaultValues: {
      qrEmailSubject: settings.qrEmailSubject,
      qrEmailBody: settings.qrEmailBody,
      responsivaEmailSubject: settings.responsivaEmailSubject,
      responsivaEmailBody: settings.responsivaEmailBody,
    },
  })
  const mutation = useSaveSettings('Plantillas de correo guardadas')
  return (
    <FormSection
      title="Plantillas de correo"
      description="Se usan para preparar el mensaje con mailto: al enviar responsivas y pases temporales; puedes ajustar asunto y cuerpo con marcadores."
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={handleSubmit((values) =>
          mutation.mutate({
            qrEmailSubject: values.qrEmailSubject.trim(),
            qrEmailBody: values.qrEmailBody.trim(),
            responsivaEmailSubject: values.responsivaEmailSubject.trim(),
            responsivaEmailBody: values.responsivaEmailBody.trim(),
          }),
        )}
      >
        <EmailTemplatesFields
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
