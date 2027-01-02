import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { AuthContext } from '@/features/auth/hooks/auth-context'
import type { Capability } from '@/features/auth'
import { mediaSearchSchema } from '../schemas'
import { MediaPage } from './media-page'

vi.mock('./media-inventory-view', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./media-inventory-view')>()
  return {
    ...actual,
    InventoryMediaView: () => null,
    useMediaPageActions: () => ({
      form: null,
      setForm: () => {},
      assignId: null,
      setAssignId: () => {},
      onAssign: undefined,
      onEdit: undefined,
    }),
  }
})

function renderPage(capabilities: Capability[]) {
  const auth = {
    status: 'signed-in' as const,
    user: null,
    can: (capability: Capability) => capabilities.includes(capability),
    signIn: async () => {},
    completeSetup: async () => {},
    signOut: async () => {},
  }
  return renderToStaticMarkup(
    (
      <AuthContext.Provider value={auth}>
        <MediaPage
          query={mediaSearchSchema.parse({})}
          onUpdate={() => {}}
          onOpen={() => {}}
        />
      </AuthContext.Provider>
    ) as ReactNode,
  )
}

describe('botón de conteo de uso en Medios', () => {
  it('se muestra con media.view y personnel.view', () => {
    const markup = renderPage(['media.view', 'personnel.view'])
    expect(markup).toContain('Conteo de uso')
  })

  it('se oculta si falta media.view', () => {
    expect(renderPage(['personnel.view'])).not.toContain('Conteo de uso')
  })

  it('se oculta si falta personnel.view', () => {
    expect(renderPage(['media.view'])).not.toContain('Conteo de uso')
  })
})
