import { useState } from 'react'
import { toast } from 'sonner'

import { datedExportName, saveBlob } from '@/lib/download'
import { downloadPersonnelExport } from '../api/personnel-api'
import {
  effectiveExportMediaTypeIds,
  toggleExportMediaTypeId,
} from '../domain/export-selection'
import type { PersonnelSearch } from '../schemas'

export type PersonnelExportKind = {
  label: string
  options: { group?: 'unit'; format?: 'zip' }
  extension?: 'xlsx' | 'zip'
}

export const PERSONNEL_EXPORT_KINDS: PersonnelExportKind[] = [
  { label: 'Hoja única', options: {} },
  { label: 'Separado por unidad', options: { group: 'unit' } },
  {
    label: 'Todas las unidades (ZIP)',
    options: { group: 'unit', format: 'zip' },
    extension: 'zip',
  },
]

export function usePersonnelExport(
  query: PersonnelSearch,
  mediaTypes: Array<{ id: string; name: string }>,
) {
  const [selectedByUser, setSelectedByUser] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)
  const allIds = mediaTypes.map((type) => type.id)
  const selectedIds = effectiveExportMediaTypeIds(selectedByUser, allIds)
  const hasSelection = allIds.length === 0 || selectedIds.length > 0
  function toggle(id: string) {
    setSelectedByUser(toggleExportMediaTypeId(selectedIds, id))
  }
  async function run(kind: PersonnelExportKind) {
    if (busy || !hasSelection) return
    setBusy(true)
    try {
      const blob = await downloadPersonnelExport(query, {
        ...kind.options,
        mediaTypeIds: allIds.length > 0 ? selectedIds : undefined,
      })
      saveBlob(blob, datedExportName('Personal_Nexa', kind.extension ?? 'xlsx'))
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'No se pudo exportar',
      )
    } finally {
      setBusy(false)
    }
  }
  return { busy, selectedIds, hasSelection, toggle, run }
}
