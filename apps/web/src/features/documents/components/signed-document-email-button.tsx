import { Mail } from 'lucide-react'

import { EmailRecipientDialog } from '@/components/shared/email-recipient-dialog'
import { Button } from '@/components/ui/button'
import { useSignedDocumentEmail } from '../hooks/use-signed-document-email'
import type { SignedDocument } from '../schemas'

export function SignedDocumentEmailButton({
  document,
  disabled = false,
  size = 'default',
}: {
  document: SignedDocument
  disabled?: boolean
  size?: 'default' | 'sm'
}) {
  const email = useSignedDocumentEmail(document)
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size={size}
        disabled={disabled || email.sending}
        onClick={email.request}
      >
        <Mail aria-hidden="true" />
        {email.sending ? 'Preparando…' : 'Enviar por correo'}
      </Button>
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
    </>
  )
}
