import { useState } from 'react'

import { FormActions } from '@/components/shared/form-actions'
import { FormField } from '@/components/shared/form-field'
import { Modal } from '@/components/shared/modal'
import { isValidEmail, normalizeEmail } from '@/lib/mailto'

export function EmailRecipientDialog({
  title,
  description,
  initialEmail,
  isPending,
  error,
  onClose,
  onSubmit,
}: {
  title: string
  description: string
  initialEmail?: string | null
  isPending: boolean
  error?: unknown
  onClose: () => void
  onSubmit: (email: string) => void
}) {
  const [email, setEmail] = useState(initialEmail ?? '')
  const invalid = email.length > 0 && !isValidEmail(email)

  return (
    <Modal open onClose={onClose} title={title} description={description}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          if (isValidEmail(email)) onSubmit(normalizeEmail(email))
        }}
      >
        <FormField
          id="recipient-email"
          label="Correo electrónico"
          type="email"
          autoComplete="email"
          maxLength={254}
          value={email}
          error={invalid ? 'Correo electrónico inválido' : undefined}
          onChange={(event) => setEmail(event.target.value)}
        />
        <FormActions
          error={error}
          isPending={isPending}
          disabled={!isValidEmail(email)}
          submitLabel="Guardar y enviar"
          pendingLabel="Guardando…"
          onCancel={onClose}
        />
      </form>
    </Modal>
  )
}
