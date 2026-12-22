import { Download } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { PanelSection } from '@/components/shared/panel-kit'
import { Button } from '@/components/ui/button'
import { apiErrorMessage } from '@/lib/api-error'
import { downloadSignedDocument } from '../api/documents-api'
import type { SignedDocument } from '../schemas'

function DocumentRow({
  document,
  downloading,
  onDownload,
}: {
  document: SignedDocument
  downloading: boolean
  onDownload: () => void
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2 text-sm">
      <span>
        {document.kind === 'generated'
          ? `Generada · v${document.templateVersion ?? 1}`
          : 'PDF adjunto'}{' '}
        · {document.signedAt.slice(0, 10)}
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={downloading}
        onClick={onDownload}
      >
        <Download aria-hidden="true" />
        Descargar
      </Button>
    </div>
  )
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
  const [downloading, setDownloading] = useState<string | null>(null)
  const download = async (document: SignedDocument) => {
    setDownloading(document.id)
    try {
      const blob = await downloadSignedDocument(document.id)
      const url = URL.createObjectURL(blob)
      const anchor = window.document.createElement('a')
      anchor.href = url
      anchor.download = `responsiva-${document.id}.pdf`
      anchor.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      toast.error(apiErrorMessage(error, 'No se pudo descargar la responsiva'))
    } finally {
      setDownloading(null)
    }
  }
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
              downloading={downloading === document.id}
              onDownload={() => void download(document)}
            />
          ))}
        </div>
      )}
    </PanelSection>
  )
}
