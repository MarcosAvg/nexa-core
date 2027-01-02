import {
  downloadImportConflictReport,
  downloadImportTemplate,
} from '../api/ticket-import-api'
import {
  toError,
  type SetState,
  type TicketImportState,
} from './ticket-import-actions'

function triggerDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export async function downloadTemplateAction(input: {
  setState: SetState
  mediaTypeIds?: string[]
}): Promise<void> {
  const { setState, mediaTypeIds } = input
  setState((prev) => ({ ...prev, templateDownloading: true }))
  try {
    triggerDownload(
      await downloadImportTemplate(mediaTypeIds),
      'Plantilla_Solicitudes_Nexa.xlsx',
    )
  } catch (error) {
    setState((prev) => ({ ...prev, previewError: toError(error) }))
  } finally {
    setState((prev) => ({ ...prev, templateDownloading: false }))
  }
}

export async function downloadReportAction(input: {
  state: TicketImportState
  setState: SetState
  previewPending: boolean
}): Promise<void> {
  const { state, setState, previewPending } = input
  if (!state.file || state.reportDownloading || previewPending) return
  setState((prev) => ({
    ...prev,
    reportDownloading: true,
    previewError: null,
  }))
  try {
    const blob = await downloadImportConflictReport({
      fileName: state.file.name,
      fileBase64: state.file.base64,
      decisions: state.decisions,
      selected: [...state.selected],
    })
    const date = new Date().toISOString().slice(0, 10)
    triggerDownload(blob, `Reporte_Conflictos_Importacion_${date}.xlsx`)
  } catch (error) {
    setState((prev) => ({ ...prev, previewError: toError(error) }))
  } finally {
    setState((prev) => ({ ...prev, reportDownloading: false }))
  }
}
