import { Download } from 'lucide-react'
import { useEffect, useState } from 'react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { Modal } from '@/components/shared/modal'
import { Button } from '@/components/ui/button'
import {
  downloadSignedDocument,
  type SignedDocument,
} from '@/features/documents'

function ResponsivaPreview({
  url,
  title,
  fileName,
}: {
  url: string
  title: string
  fileName: string
}) {
  const download = () => {
    const anchor = window.document.createElement('a')
    anchor.href = url
    anchor.download = fileName
    anchor.click()
  }
  return (
    <>
      <iframe
        title={title}
        src={url}
        className="h-[65svh] w-full rounded-lg border bg-card"
      />
      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={download}
        >
          <Download aria-hidden="true" />
          Descargar PDF
        </Button>
      </div>
    </>
  )
}

export function ResponsivaViewDialog({
  signedDocument,
  onClose,
}: {
  signedDocument: SignedDocument
  onClose: () => void
}) {
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState<unknown>(null)
  useEffect(() => {
    let active = true
    let objectUrl: string | null = null
    void downloadSignedDocument(signedDocument.id)
      .then((blob) => {
        if (!active) return
        objectUrl = URL.createObjectURL(blob)
        setUrl(objectUrl)
      })
      .catch((nextError: unknown) => {
        if (active) setError(nextError)
      })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [signedDocument.id])
  const title =
    signedDocument.kind === 'generated'
      ? 'Responsiva firmada'
      : 'Responsiva adjunta'
  const loading = !url && !error
  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      description={`Registrada el ${signedDocument.signedAt.slice(0, 10)}`}
      className="max-w-3xl"
      fullScreenOnMobile
    >
      <div className="flex flex-col gap-3">
        {error ? <ErrorAlert error={error} /> : null}
        {loading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Cargando documento…
          </p>
        ) : null}
        {url ? (
          <ResponsivaPreview
            url={url}
            title={title}
            fileName={`responsiva-${signedDocument.id}.pdf`}
          />
        ) : null}
      </div>
    </Modal>
  )
}
