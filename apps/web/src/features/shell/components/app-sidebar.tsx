import { Link } from '@tanstack/react-router'
import { PanelLeftIcon } from 'lucide-react'

import { ThemeToggle } from '@/components/shared/theme-toggle'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'
import { cn } from '@/lib/utils'
import {
  visibleNavSections,
  type NavItem,
  type NavSection,
} from '../navigation'
import { UnreadBadge } from './unread-badge'

interface NavLinkProps {
  item: NavItem
  collapsed: boolean
  unreadCount: number
  onNavigate?: () => void
}

function NavLink({ item, collapsed, unreadCount, onNavigate }: NavLinkProps) {
  const Icon = item.icon
  const base = cn(
    'relative flex items-center gap-3 rounded-lg px-3 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none',
    collapsed ? 'size-10 justify-center p-0' : 'h-11 lg:h-9',
  )
  const unread = item.to === '/notificaciones' ? unreadCount : 0
  return (
    <Link
      to={item.to}
      onClick={onNavigate}
      activeOptions={{ exact: item.to === '/' }}
      aria-label={collapsed ? item.label : undefined}
      title={collapsed ? item.label : undefined}
      activeProps={{
        className: cn(base, 'bg-primary/10 font-semibold text-primary'),
      }}
      inactiveProps={{
        className: cn(
          base,
          'text-sidebar-foreground/85 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
        ),
      }}
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      <span className={cn('truncate', collapsed && 'sr-only')}>
        {item.label}
      </span>
      {unread > 0 ? (
        <UnreadBadge
          count={unread}
          className={
            collapsed ? 'absolute top-0.5 right-0.5 min-w-3 px-0.5' : 'ml-auto'
          }
        />
      ) : null}
    </Link>
  )
}

function NavGroup({
  section,
  collapsed,
  unreadCount,
  onNavigate,
}: {
  section: NavSection
  collapsed: boolean
  unreadCount: number
  onNavigate?: () => void
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <h2
        className={cn(
          'mb-0.5 flex h-7 shrink-0 items-center px-3 text-xs font-medium text-sidebar-foreground/70',
          collapsed && 'sr-only',
        )}
      >
        {section.label}
      </h2>
      {section.items.map((item) => (
        <NavLink
          key={item.to}
          item={item}
          collapsed={collapsed}
          unreadCount={unreadCount}
          onNavigate={onNavigate}
        />
      ))}
    </div>
  )
}

function SidebarHeader({
  collapsed,
  onToggle,
}: {
  collapsed: boolean
  onToggle?: () => void
}) {
  return (
    <div
      className={cn(
        'mx-3 flex h-14 shrink-0 items-center border-b border-sidebar-border',
        collapsed ? 'justify-center' : 'justify-between px-1',
      )}
    >
      {collapsed ? null : (
        <span className="px-1 text-lg font-semibold tracking-tight">Nexa</span>
      )}
      {onToggle ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-9"
          aria-label={collapsed ? 'Expandir navegación' : 'Colapsar navegación'}
          aria-expanded={!collapsed}
          onClick={onToggle}
        >
          <PanelLeftIcon aria-hidden="true" />
        </Button>
      ) : null}
    </div>
  )
}

interface AppSidebarProps {
  className?: string
  collapsed?: boolean
  onToggle?: () => void
  onNavigate?: () => void
  mobile?: boolean
  unreadCount: number
}

/** Navegación agrupada por áreas; colapsable en escritorio y embebible en una hoja. */
export function AppSidebar({
  className,
  collapsed = false,
  onToggle,
  onNavigate,
  mobile = false,
  unreadCount,
}: AppSidebarProps) {
  const { can } = useAuth()
  const sections = visibleNavSections(can)
  return (
    <div
      className={cn(
        'flex min-h-0 min-w-0 grow flex-col gap-1 bg-sidebar text-sidebar-foreground',
        className,
      )}
    >
      <SidebarHeader collapsed={collapsed} onToggle={onToggle} />
      <nav
        aria-label="Módulos"
        className={cn(
          'min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3',
          collapsed ? 'space-y-2 px-1 pt-1' : 'space-y-3 px-3 pt-2',
          mobile && 'pb-[calc(0.75rem+var(--app-safe-bottom))]',
        )}
      >
        {sections.map((section) => (
          <NavGroup
            key={section.id}
            section={section}
            collapsed={collapsed}
            unreadCount={unreadCount}
            onNavigate={onNavigate}
          />
        ))}
      </nav>
      {mobile ? (
        <div className="flex shrink-0 items-center gap-1 border-t border-sidebar-border px-3 pt-2 pb-[calc(0.5rem+var(--app-safe-bottom))] text-sm text-sidebar-foreground/70">
          <ThemeToggle />
          <span>Tema</span>
        </div>
      ) : null}
    </div>
  )
}
