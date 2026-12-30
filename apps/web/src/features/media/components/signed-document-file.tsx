import { Download } from 'lucide-react'
import { useEffect, useState } from 'react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { Button } from '@/components/ui/button'
import { downloadSignedDocument } from '@/features/documents'

function SignedPdfFrame({ url, fileName }: { url: string; fileName: string }) {
  const download = () => {
    const anchor = window.document.createElement('a')
    anchor.href = url
    anchor.download = fileName
    anchor.click()
  }
  return (
    <>
      <iframe
        title={fileName}
        src={`${url}#toolbar=0&navpanes=0&scrollbar=0&view=FitH`}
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

export function SignedDocumentFileView({
  id,
  fileName,
}: {
  id: string
  fileName: string
}) {
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState<unknown>(null)
  useEffect(() => {
    let active = true
    let objectUrl: string | null = null
    void downloadSignedDocument(id)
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
  }, [id])
  if (error) return <ErrorAlert error={error} />
  if (!url) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        Cargando documento…
      </p>
    )
  }
  return <SignedPdfFrame url={url} fileName={fileName} />
}
