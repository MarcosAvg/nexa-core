import { useMemo, useState, type ReactNode } from 'react'

import { useAuth } from '@/features/auth'
import { MediaDetailPage, PersonMediaPanel } from '@/features/media'
import { PersonnelDetailPage } from '@/features/personnel'
import {
  DetailPanelProvider,
  type DetailPanelController,
  type DetailPanelTarget,
} from '@/lib/detail-panel'

export function DetailPanelHost({ children }: { children: ReactNode }) {
  const { can } = useAuth()
  const [stack, setStack] = useState<DetailPanelTarget[]>([])
  const controller = useMemo<DetailPanelController>(
    () => ({
      openPerson: (id) => {
        if (!can('personnel.view')) return
        setStack((current) => [...current, { kind: 'person', id }])
      },
      openMedia: (id) => {
        if (!can('media.view')) return
        setStack((current) => [...current, { kind: 'media', id }])
      },
      close: () => setStack((current) => current.slice(0, -1)),
    }),
    [can],
  )
  const current = stack[stack.length - 1]
  return (
    <DetailPanelProvider value={controller}>
      {children}
      {current?.kind === 'person' ? (
        <PersonnelDetailPage
          key={current.id}
          id={current.id}
          onClose={controller.close}
          renderMediaSection={(person, media, nodes) => (
            <PersonMediaPanel
              person={person}
              media={media}
              nodes={nodes}
              embedded
            />
          )}
        />
      ) : null}
      {current?.kind === 'media' ? (
        <MediaDetailPage
          key={current.id}
          id={current.id}
          onClose={controller.close}
        />
      ) : null}
    </DetailPanelProvider>
  )
}
