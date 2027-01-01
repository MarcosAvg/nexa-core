import { useQueryClient } from '@tanstack/react-query'
import { Check, Copy, Download, Mail } from 'lucide-react'
import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { EmailRecipientDialog } from '@/components/shared/email-recipient-dialog'
import { Button } from '@/components/ui/button'
import { openMailto } from '@/lib/mailto'
import { provisionalAccessKeys } from '@/lib/query-keys'

import { savePersonEmail } from '../api/provisional-access-api'

function passUrl(token: string): string {
  const origin = typeof window === 'undefined' ? '' : window.location.origin
  return `${origin}/acceso-provisional?token=${encodeURIComponent(token)}`
}

function useQrDataUrl(url: string): string {
  const [dataUrl, setDataUrl] = useState('')
  useEffect(() => {
    let active = true
    QRCode.toDataURL(url, { width: 320, margin: 1 })
      .then((value) => {
        if (active) setDataUrl(value)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [url])
  return dataUrl
}

function useCopyLink(url: string) {
  const [copied, setCopied] = useState(false)
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      toast.success('Enlace copiado')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('No se pudo copiar el enlace')
    }
  }
  return { copied, copyLink }
}

function downloadQr(dataUrl: string, fileName: string) {
  const anchor = document.createElement('a')
  anchor.href = dataUrl
  anchor.download = `${fileName}.png`
  anchor.click()
}

function QrActions({
  dataUrl,
  url,
  fileName,
  onEmail,
}: {
  dataUrl: string
  url: string
  fileName: string
  onEmail: () => void
}) {
  const { copied, copyLink } = useCopyLink(url)
  return (
    <div className="flex flex-wrap justify-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-11"
        onClick={() => downloadQr(dataUrl, fileName)}
      >
        <Download aria-hidden="true" />
        Descargar PNG
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-11"
        onClick={() => void copyLink()}
      >
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        Copiar enlace
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-11"
        onClick={onEmail}
      >
        <Mail aria-hidden="true" />
        Enviar por correo
      </Button>
    </div>
  )
}

type PassEmailInput = {
  personId: string
  personName: string
  personEmail: string | null
  mediaTypeName: string
  url: string
  fileName: string
  dataUrl: string
}

function sendPassEmail(input: PassEmailInput, recipient: string) {
  downloadQr(input.dataUrl, input.fileName)
  openMailto({
    to: recipient,
    subject: `Pase temporal de ${input.personName}`,
    body: `Hola ${input.personName},\n\nAdjunto encontrarás tu pase temporal con código QR para ${input.mediaTypeName}. También puedes abrirlo con este enlace:\n${input.url}\n\nSaludos.`,
  })
  toast.info('Se descargó el QR; adjúntalo en tu correo antes de enviar')
}

function usePassEmail(input: PassEmailInput) {
  const queryClient = useQueryClient()
  const [savedEmail, setSavedEmail] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const recipient = savedEmail ?? input.personEmail ?? ''

  function requestEmail() {
    if (recipient) {
      sendPassEmail(input, recipient)
      return
    }
    setError(null)
    setOpen(true)
  }

  async function saveAndSend(email: string) {
    setSaving(true)
    setError(null)
    try {
      const saved = await savePersonEmail(input.personId, email)
      setSavedEmail(saved)
      setOpen(false)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['personnel'] }),
        queryClient.invalidateQueries({
          queryKey: provisionalAccessKeys.personPasses(input.personId),
        }),
        queryClient.invalidateQueries({
          queryKey: provisionalAccessKeys.passes,
        }),
      ])
      sendPassEmail(input, saved)
    } catch (caught) {
      setError(caught)
    } finally {
      setSaving(false)
    }
  }
  return {
    open,
    saving,
    error,
    recipient,
    requestEmail,
    saveAndSend,
    close: () => setOpen(false),
  }
}

export function QrImage({
  token,
  fileName,
  personId,
  personName,
  personEmail,
  mediaTypeName,
}: {
  token: string
  fileName: string
  personId: string
  personName: string
  personEmail: string | null
  mediaTypeName: string
}) {
  const url = passUrl(token)
  const dataUrl = useQrDataUrl(url)
  const email = usePassEmail({
    personId,
    personName,
    personEmail,
    mediaTypeName,
    url,
    fileName,
    dataUrl,
  })
  if (!dataUrl) {
    return <p className="text-xs text-muted-foreground">Generando código QR…</p>
  }
  return (
    <div className="flex flex-col items-center gap-2">
      <img
        src={dataUrl}
        alt={`Código QR del pase temporal ${fileName}`}
        className="size-44 rounded-lg border bg-white p-2"
      />
      <QrActions
        dataUrl={dataUrl}
        url={url}
        fileName={fileName}
        onEmail={email.requestEmail}
      />
      {email.open ? (
        <EmailRecipientDialog
          title="Registrar correo"
          description={`${personName} no tiene correo registrado. Captura uno para guardarlo y preparar el correo.`}
          isPending={email.saving}
          error={email.error}
          onClose={email.close}
          onSubmit={(value) => void email.saveAndSend(value)}
        />
      ) : null}
    </div>
  )
}
