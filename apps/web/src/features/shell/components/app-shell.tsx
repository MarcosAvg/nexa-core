import { useRouterState } from '@tanstack/react-router'
import { useState, type ReactNode } from 'react'

import { useUnreadNotifications } from '@/features/notifications'
import { cn } from '@/lib/utils'
import { isDetailRoute } from '../navigation'
import { AppSidebar } from './app-sidebar'
import { AppTabbar } from './app-tabbar'
import { AppTopbar } from './app-topbar'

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

/** Armazón de la aplicación autenticada: navegación lateral o inferior y contenido. */
export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  const unreadCount = useUnreadNotifications()
  const showTabbar = !isDetailRoute(pathname)

  return (
    <div className="flex min-h-svh w-full bg-background text-foreground">
      <SkipLink />
      <aside className="sticky top-0 hidden h-svh shrink-0 py-3 pl-3 lg:flex">
        <AppSidebar
          collapsed={collapsed}
          onToggle={() => setCollapsed((value) => !value)}
          unreadCount={unreadCount}
          className={cn(
            'overflow-hidden rounded-2xl border border-sidebar-border bg-sidebar/50 shadow-xs transition-[width] duration-200 motion-reduce:transition-none',
            collapsed ? 'w-16' : 'w-64',
          )}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <AppTopbar pathname={pathname} unreadCount={unreadCount} />
        <main
          id="main-content"
          className={cn(
            'mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-6 p-4 lg:p-6',
            showTabbar && 'pb-[calc(5rem+var(--app-safe-bottom))] lg:pb-6',
          )}
        >
          {children}
        </main>
      </div>

      {showTabbar ? <AppTabbar unreadCount={unreadCount} /> : null}
    </div>
  )
}
