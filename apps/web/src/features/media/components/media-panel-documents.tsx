import { Download } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { PanelSection } from '@/components/shared/panel-kit'
import { Button } from '@/components/ui/button'
import {
  downloadSignedDocument,
  type SignedDocument,
} from '@/features/documents'
import { apiErrorMessage } from '@/lib/api-error'

export function MediaPanelDocuments({
  documents,
}: {
  documents: SignedDocument[]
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
    <PanelSection title="Responsivas">
      {documents.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Sin responsivas registradas.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {documents.map((document) => (
            <div
              key={document.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
            >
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
                disabled={downloading === document.id}
                onClick={() => void download(document)}
              >
                <Download aria-hidden="true" />
                Descargar
              </Button>
            </div>
          ))}
        </div>
      )}
    </PanelSection>
  )
}
