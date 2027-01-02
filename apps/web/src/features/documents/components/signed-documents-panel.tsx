import { Download } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { PanelSection } from '@/components/shared/panel-kit'
import { Button } from '@/components/ui/button'
import { apiErrorMessage } from '@/lib/api-error'
import { saveBlob } from '@/lib/download'
import { downloadSignedDocument } from '../api/documents-api'
import type { SignedDocument } from '../schemas'
import { SignedDocumentEmailButton } from './signed-document-email-button'

function documentKindLabel(document: SignedDocument): string {
  if (document.kind === 'generated') {
    return `Generada · v${document.templateVersion ?? 1}`
  }
  if (document.kind === 'legacy') return 'Entrega histórica (sin archivo)'
  return 'PDF adjunto'
}

function DocumentRow({
  document,
  downloading,
  onDownload,
}: {
  document: SignedDocument
  downloading: boolean
  onDownload: () => void
}) {
  const legacy = document.kind === 'legacy'
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2 text-sm">
      <span>
        {documentKindLabel(document)} · {document.mediaTypeName} ·{' '}
        {document.mediaIdentifier ?? 'Sin folio'} ·{' '}
        {document.signedAt.slice(0, 10)}
      </span>
      {legacy ? null : (
        <div className="flex flex-wrap gap-2">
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
          <SignedDocumentEmailButton
            document={document}
            disabled={downloading}
            size="sm"
          />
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
              onDownload={() => void download.download(document)}
            />
          ))}
        </div>
      )}
    </PanelSection>
  )
}
