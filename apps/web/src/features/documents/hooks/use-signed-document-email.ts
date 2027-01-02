import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { apiErrorMessage } from '@/lib/api-error'
import { saveBlob } from '@/lib/download'
import { formatTemplateDate, renderEmailTemplate } from '@/lib/email-templates'
import { openMailto } from '@/lib/mailto'
import { downloadSignedDocument, savePersonEmail } from '../api/documents-api'
import type { MailTemplateSettings, SignedDocument } from '../schemas'
import { useMailTemplates } from './use-mail-templates'

async function sendDocumentEmail(
  document: SignedDocument,
  email: string,
  templates: MailTemplateSettings,
) {
  const blob = await downloadSignedDocument(document.id)
  saveBlob(blob, document.fileName)
  const message = renderEmailTemplate(templates.responsiva, {
    nombre: document.personName,
    tipo: document.mediaTypeName,
    folio: document.mediaIdentifier ?? '—',
    empleado: document.employeeNumber ?? '—',
    unidad: document.organizationalUnitName,
    fecha: formatTemplateDate(document.signedAt, templates.timezone),
    organizacion: templates.organizationName,
  })
  openMailto({ to: email, subject: message.subject, body: message.body })
  toast.info(
    'Se descargó la responsiva; adjúntala en tu correo antes de enviar',
  )
}

async function invalidateSavedEmail(queryClient: QueryClient) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['personnel'] }),
    queryClient.invalidateQueries({ queryKey: ['documents'] }),
  ])
}

export function useSignedDocumentEmail(document: SignedDocument) {
  const queryClient = useQueryClient()
  const templates = useMailTemplates()
  const [sending, setSending] = useState(false)
  const [emailTarget, setEmailTarget] = useState<SignedDocument | null>(null)
  const [savingEmail, setSavingEmail] = useState(false)
  const [saveEmailError, setSaveEmailError] = useState<unknown>(null)
  const send = async (target: SignedDocument, email: string) => {
    if (!templates.data) {
      toast.error('No se pudieron cargar las plantillas de correo')
      return
    }
    setSending(true)
    try {
      await sendDocumentEmail(target, email, templates.data)
    } catch (error) {
      toast.error(apiErrorMessage(error, 'No se pudo preparar el correo'))
    } finally {
      setSending(false)
    }
  }
  const request = () => {
    if (!templates.data) {
      toast.error('No se pudieron cargar las plantillas de correo')
      return
    }
    if (document.personEmail) {
      void send(document, document.personEmail)
      return
    }
    setSaveEmailError(null)
    setEmailTarget(document)
  }
  const saveAndSend = async (email: string) => {
    if (!emailTarget) return
    setSavingEmail(true)
    setSaveEmailError(null)
    try {
      const saved = await savePersonEmail(emailTarget.personId, email)
      setEmailTarget(null)
      await invalidateSavedEmail(queryClient)
      await send(emailTarget, saved)
    } catch (error) {
      setSaveEmailError(error)
    } finally {
      setSavingEmail(false)
    }
  }
  return {
    sending,
    emailTarget,
    savingEmail,
    saveEmailError,
    request,
    saveAndSend,
    cancel: () => setEmailTarget(null),
  }
}
