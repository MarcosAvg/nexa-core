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
  mobile: boolean
  unreadCount: number
  onNavigate?: () => void
}

function NavLink({
  item,
  collapsed,
  mobile,
  unreadCount,
  onNavigate,
}: NavLinkProps) {
  const Icon = item.icon
  const base = cn(
    'relative flex items-center gap-2 rounded-lg px-2.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none',
    mobile ? 'min-h-11' : 'min-h-9',
    collapsed && 'justify-center px-0',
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
        className: cn(
          base,
          'bg-sidebar-accent font-semibold text-sidebar-accent-foreground',
        ),
      }}
      inactiveProps={{
        className: cn(
          base,
          'text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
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
  mobile,
  unreadCount,
  onNavigate,
}: {
  section: NavSection
  collapsed: boolean
  mobile: boolean
  unreadCount: number
  onNavigate?: () => void
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <h2
        className={cn(
          'px-2.5 py-1 text-xs font-medium text-muted-foreground',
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
          mobile={mobile}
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
        'flex h-14 shrink-0 items-center border-b border-sidebar-border',
        collapsed ? 'justify-center px-1' : 'justify-between px-4',
      )}
    >
      {collapsed ? null : (
        <span className="text-lg font-semibold tracking-tight">Nexa</span>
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
        'flex min-h-0 min-w-0 grow flex-col bg-sidebar text-sidebar-foreground',
        className,
      )}
    >
      <SidebarHeader collapsed={collapsed} onToggle={onToggle} />
      <nav
        aria-label="Módulos"
        className={cn(
          'min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain py-3',
          collapsed ? 'px-1.5' : 'px-3',
          mobile && 'pb-[calc(0.75rem+var(--app-safe-bottom))]',
        )}
      >
        {sections.map((section) => (
          <NavGroup
            key={section.id}
            section={section}
            collapsed={collapsed}
            mobile={mobile}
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
