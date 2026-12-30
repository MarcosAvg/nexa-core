import { useEffect, useRef, useState } from 'react'

import { Modal } from '@/components/shared/modal'
import { SignatureWorkspace } from './signature-workspace'
import type { SignaturePadHandle } from './signature-pad'

function useExpandedPad() {
  const contentRef = useRef<HTMLDivElement>(null)
  const [expanded, setExpanded] = useState(false)
  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement) setExpanded(false)
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])
  useEffect(() => {
    if (!expanded) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {})
      }
      setExpanded(false)
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [expanded])
  useEffect(
    () => () => {
      if (document.fullscreenElement === contentRef.current) {
        void document.exitFullscreen().catch(() => {})
      }
    },
    [],
  )
  const enter = () => {
    setExpanded(true)
    const element = contentRef.current
    if (element?.requestFullscreen) {
      void element.requestFullscreen().catch(() => {})
    }
  }
  const leave = () => {
    setExpanded(false)
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {})
    }
  }
  return { contentRef, expanded, enter, leave }
}

function padLayout(expanded: boolean) {
  return {
    modalClass: expanded
      ? 'inset-0 top-0 left-0 h-dvh max-h-none w-screen max-w-none translate-x-0 translate-y-0 rounded-none'
      : 'max-w-4xl',
    bodyClass: expanded
      ? 'relative flex min-h-0 flex-1 flex-col overflow-hidden p-0'
      : undefined,
  }
}

export function SignatureDialog({
  open,
  pending,
  error,
  onConfirm,
  onClose,
}: {
  open: boolean
  pending: boolean
  error: unknown
  onConfirm: (signaturePngBase64: string) => void
  onClose: () => void
}) {
  const [signature, setSignature] = useState<string | null>(null)
  const padRef = useRef<SignaturePadHandle>(null)
  const { contentRef, expanded, enter, leave } = useExpandedPad()
  const layout = padLayout(expanded)
  const close = () => {
    if (pending) return
    leave()
    onClose()
  }
  return (
    <Modal
      open={open}
      onClose={close}
      title="Firmar responsiva"
      description="Su firma se sellará en el PDF definitivo y el medio quedará entregado."
      fullScreenOnMobile
      contentRef={contentRef}
      hideHeader={expanded}
      className={layout.modalClass}
      bodyClassName={layout.bodyClass}
    >
      <SignatureWorkspace
        state={{ expanded, signature, pending, error }}
        padRef={padRef}
        onChange={setSignature}
        actions={{
          enter,
          leave,
          clear: () => padRef.current?.clear(),
          cancel: close,
          confirm: onConfirm,
        }}
      />
    </Modal>
  )
}
