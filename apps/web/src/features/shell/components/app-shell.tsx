import { useRouterState } from '@tanstack/react-router'
import { useEffect, useState, type ReactNode } from 'react'

import { useUnreadNotifications } from '@/features/notifications'
import { cn } from '@/lib/utils'
import { isDetailRoute } from '../navigation'
import { AppSidebar } from './app-sidebar'
import { AppTabbar } from './app-tabbar'
import { AppTopbar } from './app-topbar'
import { DetailPanelHost } from './detail-panel-host'
import { GlobalSearch } from './global-search'

function SkipLink() {
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:ring-2 focus:ring-ring"
    >
      Saltar al contenido
    </a>
  )
}

function useSearchShortcut() {
  const [searchOpen, setSearchOpen] = useState(false)
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey)) return
      if (event.key.toLowerCase() !== 'k') return
      const target = event.target
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
      ) {
        return
      }
      event.preventDefault()
      setSearchOpen((open) => !open)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
  return { searchOpen, setSearchOpen }
}

/** Armazón de la aplicación autenticada: navegación lateral o inferior y contenido. */
export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)
  const { searchOpen, setSearchOpen } = useSearchShortcut()
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  const unreadCount = useUnreadNotifications()
  const showTabbar = !isDetailRoute(pathname)

  return (
    <DetailPanelHost>
      <div className="flex min-h-svh w-full bg-background text-foreground">
        <SkipLink />
        <aside
          className={cn(
            'sticky top-0 hidden h-svh shrink-0 py-3 pl-3 transition-[width] duration-200 motion-reduce:transition-none lg:flex',
            collapsed ? 'w-16' : 'w-64',
          )}
        >
          <AppSidebar
            collapsed={collapsed}
            onToggle={() => setCollapsed((value) => !value)}
            unreadCount={unreadCount}
            className="overflow-hidden rounded-2xl border border-sidebar-border bg-sidebar/50 shadow-xs"
          />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <AppTopbar
            pathname={pathname}
            unreadCount={unreadCount}
            onOpenSearch={() => setSearchOpen(true)}
          />
          <main
            id="main-content"
            className={cn(
              'mx-auto flex w-full max-w-[1800px] flex-1 flex-col gap-6 p-4 lg:p-6',
              showTabbar && 'pb-[calc(5rem+var(--app-safe-bottom))] lg:pb-6',
            )}
          >
            {children}
          </main>
        </div>

        {showTabbar ? <AppTabbar unreadCount={unreadCount} /> : null}
        <GlobalSearch open={searchOpen} onOpenChange={setSearchOpen} />
      </div>
    </DetailPanelHost>
  )
}
