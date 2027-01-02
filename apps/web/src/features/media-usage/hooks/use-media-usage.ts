import { useQuery } from '@tanstack/react-query'
import { useRef, useState } from 'react'

import { apiErrorMessage } from '@/lib/api-error'
import { mediaUsageKeys } from '@/lib/query-keys'
import { fetchMediaUsageOptions } from '../api/media-usage-api'
import {
  changeThresholdAction,
  downloadUsageTemplateAction,
  exportUsageAction,
  initialUsageState,
  resetUsageState,
  selectUsageFileAction,
  type MediaUsageState,
} from './media-usage-actions'

export function useMediaUsage() {
  const optionsQuery = useQuery({
    queryKey: mediaUsageKeys.options,
    queryFn: fetchMediaUsageOptions,
  })
  const [state, setState] = useState<MediaUsageState>(initialUsageState)
  const requestId = useRef(0)
  const optionsError = optionsQuery.error
    ? apiErrorMessage(
        optionsQuery.error,
        'No se pudo cargar la configuración del conteo',
      )
    : null
  const update = (patch: Partial<MediaUsageState>) =>
    setState((prev) => ({ ...prev, ...patch }))
  return {
    ...state,
    error: state.error ?? optionsError,
    options: optionsQuery.data ?? null,
    optionsLoading: optionsQuery.isLoading,
    downloadTemplate: () =>
      void downloadUsageTemplateAction({ state, setState }),
    selectFile: (file: File) =>
      void selectUsageFileAction({ state, setState, requestId, file }),
    setThreshold: (threshold: number | null) =>
      changeThresholdAction({ state, setState, requestId, threshold }),
    setUnit: (selectedUnitId: string) => update({ selectedUnitId }),
    setCreationLimitDate: (creationLimitDate: string) =>
      update({ creationLimitDate }),
    setInactivityLimitDate: (inactivityLimitDate: string) =>
      update({ inactivityLimitDate }),
    exportXlsx: () => void exportUsageAction({ state, setState, kind: 'xlsx' }),
    exportZip: () => void exportUsageAction({ state, setState, kind: 'zip' }),
    reset: () => resetUsageState({ setState, requestId }),
  }
}
