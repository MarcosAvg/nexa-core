import { ChevronDown, Download } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { datedExportName, saveBlob } from '@/lib/download'

export type ExportMenuOption = {
  label: string
  loadFile: () => Promise<Blob>
  extension?: 'xlsx' | 'zip'
}

export function ExportMenu({
  filenamePrefix,
  options,
}: {
  filenamePrefix: string
  options: ExportMenuOption[]
}) {
  const [busy, setBusy] = useState(false)

  async function handleSelect(option: ExportMenuOption) {
    if (busy) return
    setBusy(true)
    try {
      const blob = await option.loadFile()
      saveBlob(
        blob,
        datedExportName(filenamePrefix, option.extension ?? 'xlsx'),
      )
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'No se pudo exportar',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={busy}
        >
          <Download aria-hidden="true" />
          {busy ? 'Exportando…' : 'Exportar'}
          <ChevronDown aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        {options.map((option) => (
          <DropdownMenuItem
            key={option.label}
            disabled={busy}
            onSelect={() => void handleSelect(option)}
          >
            {option.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
