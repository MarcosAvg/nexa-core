import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { LogOut } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'
import { useUnreadNotifications } from '@/features/notifications'
import { cn } from '@/lib/utils'
import { visibleNavItems, type NavItem } from '../navigation'

function NavLinks({
  items,
  unreadCount,
  className,
}: {
  items: NavItem[]
  unreadCount: number
  className?: string
}) {
  const linkClass =
    'flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors'
  return (
    <nav aria-label="Módulos" className={className}>
      {items.map((item) => {
        const Icon = item.icon
        return (
          <Link
            key={item.to}
            to={item.to}
            activeOptions={{ exact: item.to === '/' }}
            activeProps={{
              className: cn(linkClass, 'bg-muted text-foreground'),
            }}
            inactiveProps={{
              className: cn(
                linkClass,
                'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
              ),
            }}
          >
            <Icon aria-hidden="true" className="size-4" />
            <span>{item.label}</span>
            {item.to === '/notificaciones' && unreadCount > 0 ? (
              <span
                aria-label={`${unreadCount} notificaciones no leídas`}
                className="ml-auto rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground"
              >
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            ) : null}
          </Link>
        )
      })}
    </nav>
  )
}

function UserActions({ className }: { className?: string }) {
  const { user, signOut } = useAuth()
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{user?.fullName}</p>
        <p className="truncate text-xs text-muted-foreground">
          {user?.roleName ?? 'Sin rol'}
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => void signOut()}
      >
        <LogOut aria-hidden="true" />
        Salir
      </Button>
    </div>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const { can } = useAuth()
  const items = visibleNavItems(can)
  const unreadCount = useUnreadNotifications()

  return (
    <div className="flex min-h-svh bg-background">
      <aside className="sticky top-0 hidden h-svh w-60 shrink-0 flex-col border-r bg-card/60 md:flex">
        <div className="flex h-14 items-center border-b px-4">
          <span className="text-lg font-semibold tracking-tight">Nexa</span>
        </div>
        <NavLinks
          items={items}
          unreadCount={unreadCount}
          className="flex flex-1 flex-col gap-1 overflow-y-auto p-3"
        />
        <UserActions className="border-t p-3" />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 border-b bg-card/95 backdrop-blur md:hidden">
          <div className="flex h-14 items-center justify-between gap-3 px-4">
            <span className="text-lg font-semibold tracking-tight">Nexa</span>
            <UserActions />
          </div>
          <NavLinks
            items={items}
            unreadCount={unreadCount}
            className="flex gap-1 overflow-x-auto border-t px-2 py-1"
          />
        </header>
        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-4 md:p-6">
          {children}
        </main>
      </div>
    </div>
  )
}
