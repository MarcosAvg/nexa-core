import { Download } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { datedExcelName, saveBlob } from '@/lib/download'

export function ExportButton({
  filenamePrefix,
  loadFile,
}: {
  filenamePrefix: string
  loadFile: () => Promise<Blob>
}) {
  const [busy, setBusy] = useState(false)

  async function handleClick() {
    setBusy(true)
    try {
      saveBlob(await loadFile(), datedExcelName(filenamePrefix))
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'No se pudo exportar',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      className="min-h-11"
      disabled={busy}
      onClick={() => void handleClick()}
    >
      <Download aria-hidden="true" />
      {busy ? 'Exportando…' : 'Exportar XLSX'}
    </Button>
  )
}
