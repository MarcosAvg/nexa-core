import { useQueryClient } from '@tanstack/react-query'
import { Download, Mail } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { EmailRecipientDialog } from '@/components/shared/email-recipient-dialog'
import { PanelSection } from '@/components/shared/panel-kit'
import { Button } from '@/components/ui/button'
import { apiErrorMessage } from '@/lib/api-error'
import { saveBlob } from '@/lib/download'
import { formatTemplateDate, renderEmailTemplate } from '@/lib/email-templates'
import { openMailto } from '@/lib/mailto'
import { downloadSignedDocument, savePersonEmail } from '../api/documents-api'
import { useMailTemplates } from '../hooks/use-mail-templates'
import type { MailTemplateSettings, SignedDocument } from '../schemas'

function DocumentRow({
  document,
  downloading,
  sending,
  onDownload,
  onEmail,
}: {
  document: SignedDocument
  downloading: boolean
  sending: boolean
  onDownload: () => void
  onEmail: () => void
}) {
  const legacy = document.kind === 'legacy'
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2 text-sm">
      <span>
        {document.kind === 'generated'
          ? `Generada · v${document.templateVersion ?? 1}`
          : legacy
            ? 'Entrega histórica (sin archivo)'
            : 'PDF adjunto'}{' '}
        · {document.signedAt.slice(0, 10)}
      </span>
      {legacy ? null : (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={downloading || sending}
            onClick={onDownload}
          >
            <Download aria-hidden="true" />
            Descargar
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={downloading || sending}
            onClick={onEmail}
          >
            <Mail aria-hidden="true" />
            {sending ? 'Preparando…' : 'Enviar por correo'}
          </Button>
        </div>
      )}
    </div>
  )
}

function useDocumentDownload() {
  const [downloading, setDownloading] = useState<string | null>(null)
  const download = async (document: SignedDocument) => {
    setDownloading(document.id)
    try {
      const blob = await downloadSignedDocument(document.id)
      saveBlob(blob, document.fileName)
    } catch (error) {
      toast.error(apiErrorMessage(error, 'No se pudo descargar la responsiva'))
    } finally {
      setDownloading(null)
    }
  }
  return { downloading, download }
}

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

async function deliverDocumentEmail(
  document: SignedDocument,
  email: string,
  templates: MailTemplateSettings | undefined,
  setSending: (id: string | null) => void,
) {
  if (!templates) {
    toast.error('No se pudieron cargar las plantillas de correo')
    return
  }
  setSending(document.id)
  try {
    await sendDocumentEmail(document, email, templates)
  } catch (error) {
    toast.error(apiErrorMessage(error, 'No se pudo preparar el correo'))
  } finally {
    setSending(null)
  }
}

function useDocumentEmail(templates: MailTemplateSettings | undefined) {
  const queryClient = useQueryClient()
  const [sending, setSending] = useState<string | null>(null)
  const [emails, setEmails] = useState<Record<string, string>>({})
  const [emailTarget, setEmailTarget] = useState<SignedDocument | null>(null)
  const [savingEmail, setSavingEmail] = useState(false)
  const [saveEmailError, setSaveEmailError] = useState<unknown>(null)
  const send = (document: SignedDocument, email: string) =>
    deliverDocumentEmail(document, email, templates, setSending)

  const request = (document: SignedDocument) => {
    if (!templates) {
      toast.error('No se pudieron cargar las plantillas de correo')
      return
    }
    const email = emails[document.personId] ?? document.personEmail
    if (email) {
      void send(document, email)
      return
    }
    setSaveEmailError(null)
    setEmailTarget(document)
  }

  const saveAndSend = async (email: string) => {
    if (!emailTarget) return
    const document = emailTarget
    setSavingEmail(true)
    setSaveEmailError(null)
    try {
      const saved = await savePersonEmail(document.personId, email)
      setEmails((current) => ({ ...current, [document.personId]: saved }))
      setEmailTarget(null)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['personnel'] }),
        queryClient.invalidateQueries({ queryKey: ['documents'] }),
      ])
      void send(document, saved)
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

export function SignedDocumentsPanel({
  title = 'Responsivas',
  documents,
  emptyText = 'Sin responsivas registradas.',
}: {
  title?: string
  documents: SignedDocument[]
  emptyText?: string
}) {
  const download = useDocumentDownload()
  const mailTemplates = useMailTemplates()
  const email = useDocumentEmail(mailTemplates.data)
  return (
    <PanelSection title={title} framed={false}>
      {documents.length === 0 ? (
        <div className="rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground">
          {emptyText}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {documents.map((document) => (
            <DocumentRow
              key={document.id}
              document={document}
              downloading={download.downloading === document.id}
              sending={email.sending === document.id}
              onDownload={() => void download.download(document)}
              onEmail={() => email.request(document)}
            />
          ))}
        </div>
      )}
      {email.emailTarget ? (
        <EmailRecipientDialog
          title="Registrar correo"
          description={`${email.emailTarget.personName} no tiene correo registrado. Captura uno para guardarlo y preparar el correo.`}
          isPending={email.savingEmail}
          error={email.saveEmailError}
          onClose={email.cancel}
          onSubmit={(value) => void email.saveAndSend(value)}
        />
      ) : null}
    </PanelSection>
  )
}
