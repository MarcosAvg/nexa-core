import { useEffect, useState } from 'react'

import { Button } from '@/components/ui/button'
import { applyPwaUpdate } from './pwa'

export function PwaUpdatePrompt() {
  const [needsRefresh, setNeedsRefresh] = useState(false)

  useEffect(() => {
    const onUpdate = () => setNeedsRefresh(true)
    window.addEventListener('nexa:pwa-update', onUpdate)
    return () => window.removeEventListener('nexa:pwa-update', onUpdate)
  }, [])

  if (!needsRefresh) return null

  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border bg-card p-3 shadow-lg"
    >
      <span className="text-sm">Hay una nueva versión disponible.</span>
      <Button type="button" size="sm" onClick={applyPwaUpdate}>
        Actualizar
      </Button>
    </div>
  )
}
