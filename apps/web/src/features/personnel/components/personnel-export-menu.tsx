import { ChevronDown, Download } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  PERSONNEL_EXPORT_KINDS,
  usePersonnelExport,
} from '../hooks/use-personnel-export'
import type { PersonnelSearch } from '../schemas'
import { PersonnelExportOptions } from './personnel-export-options'

function ExportAction({
  kind,
  disabled,
  onRun,
}: {
  kind: (typeof PERSONNEL_EXPORT_KINDS)[number]
  disabled: boolean
  onRun: (kind: (typeof PERSONNEL_EXPORT_KINDS)[number]) => void
}) {
  return (
    <DropdownMenuItem disabled={disabled} onSelect={() => onRun(kind)}>
      {kind.label}
    </DropdownMenuItem>
  )
}

export function PersonnelExportMenu({
  query,
  mediaTypes,
}: {
  query: PersonnelSearch
  mediaTypes: Array<{ id: string; name: string }>
}) {
  const exporter = usePersonnelExport(query, mediaTypes)
  const disabled = exporter.busy || !exporter.hasSelection
  const regular = PERSONNEL_EXPORT_KINDS.filter(
    (kind) => kind.extension !== 'zip',
  )
  const zip = PERSONNEL_EXPORT_KINDS.filter((kind) => kind.extension === 'zip')
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={exporter.busy}
        >
          <Download aria-hidden="true" />
          {exporter.busy ? 'Exportando…' : 'Exportar'}
          <ChevronDown aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-64">
        {regular.map((kind) => (
          <ExportAction
            key={kind.label}
            kind={kind}
            disabled={disabled}
            onRun={(item) => void exporter.run(item)}
          />
        ))}
        <DropdownMenuSeparator />
        <PersonnelExportOptions
          mediaTypes={mediaTypes}
          selectedIds={exporter.selectedIds}
          disabled={exporter.busy}
          onToggle={exporter.toggle}
        />
        <DropdownMenuSeparator />
        {zip.map((kind) => (
          <ExportAction
            key={kind.label}
            kind={kind}
            disabled={disabled}
            onRun={(item) => void exporter.run(item)}
          />
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
