import { Modal } from '@/components/shared/modal'
import type { SignedDocument } from '@/features/documents'
import { SignedDocumentFileView } from './signed-document-file'

export function ResponsivaViewDialog({
  signedDocument,
  onClose,
}: {
  signedDocument: SignedDocument
  onClose: () => void
}) {
  const title =
    signedDocument.kind === 'generated'
      ? 'Responsiva firmada'
      : 'Responsiva adjunta'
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
        <SignedDocumentFileView
          id={signedDocument.id}
          fileName={signedDocument.fileName}
        />
      </div>
    </Modal>
  )
}
