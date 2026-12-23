import { createContext, useContext } from 'react'

export type DetailPanelTarget =
  { kind: 'person'; id: string } | { kind: 'media'; id: string }

export type DetailPanelController = {
  openPerson: (id: string) => void
  openMedia: (id: string) => void
  close: () => void
}

const DetailPanelContext = createContext<DetailPanelController | null>(null)

export const DetailPanelProvider = DetailPanelContext.Provider

export function useDetailPanel(): DetailPanelController {
  const value = useContext(DetailPanelContext)
  if (!value) {
    throw new Error('useDetailPanel must be used within DetailPanelHost')
  }
  return value
}
