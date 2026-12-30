import { Button } from '@/components/ui/button'
import type { ResponsivaResult } from '@/features/documents'
import { SignedDocumentFileView } from './signed-document-file'

export function ResponsivaSignedResult({
  document,
  onClose,
}: {
  document: ResponsivaResult
  onClose: () => void
}) {
  return (
    <div className="flex flex-col gap-3">
      <SignedDocumentFileView id={document.id} fileName={document.fileName} />
      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={onClose}
        >
          Cerrar
        </Button>
      </div>
    </div>
  )
}
