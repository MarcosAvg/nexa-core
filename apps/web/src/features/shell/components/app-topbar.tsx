import { Link, useNavigate, useRouter } from '@tanstack/react-router'
import { ArrowLeftIcon, BellIcon, SearchIcon } from 'lucide-react'
import { ThemeToggle } from '@/components/shared/theme-toggle'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  breadcrumbTrail,
  isDetailRoute,
  mobileHeaderTitle,
} from '../navigation'
import { AppBreadcrumbs } from './breadcrumbs'
import { unreadCountLabel, unreadCountText } from './unread-badge'
import { UserMenu } from './user-menu'

function SearchButton({ onOpenSearch }: { onOpenSearch: () => void }) {
  const shortcut =
    typeof navigator !== 'undefined' &&
    /Mac|iPhone|iPad/.test(navigator.userAgent)
      ? '⌘K'
      : 'Ctrl K'
  return (
    <Button
      type="button"
      variant="outline"
      size="lg"
      className="size-11 gap-2 px-0 text-muted-foreground max-lg:rounded-xl md:w-auto md:px-2.5 lg:h-9"
      aria-label="Buscar módulos"
      onClick={onOpenSearch}
    >
      <SearchIcon aria-hidden="true" />
      <span className="hidden md:inline">Buscar</span>
      <kbd className="hidden items-center rounded border bg-muted px-1.5 font-mono text-[10px] text-foreground/70 md:inline-flex">
        {shortcut}
      </kbd>
    </Button>
  )
}

function NotificationBell({ unreadCount }: { unreadCount: number }) {
  return (
    <Link
      to="/notificaciones"
      search={{ page: 1, unread: '' }}
      aria-label={unreadCountLabel(unreadCount)}
      className="relative inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:size-9"
    >
      <BellIcon aria-hidden="true" className="size-4" />
      {unreadCount > 0 ? (
        <span
          aria-hidden="true"
          className="absolute top-0.5 right-0.5 inline-flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-4 font-semibold text-primary-foreground"
        >
          {unreadCountText(unreadCount)}
        </span>
      ) : null}
    </Link>
  )
}

function BackButton({ pathname }: { pathname: string }) {
  const router = useRouter()
  const navigate = useNavigate()
  const backTo = breadcrumbTrail(pathname)[0]?.to

  function goBack() {
    if (router.history.canGoBack()) {
      router.history.back()
      return
    }
    if (backTo) void navigate({ to: backTo })
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="size-11 shrink-0 rounded-xl lg:hidden"
      aria-label="Volver"
      onClick={goBack}
    >
      <ArrowLeftIcon aria-hidden="true" />
    </Button>
  )
}

function MobileContext({ pathname }: { pathname: string }) {
  const detail = isDetailRoute(pathname)
  return (
    <>
      {detail ? <BackButton pathname={pathname} /> : null}
      <p className="min-w-0 flex-1 truncate px-1 text-sm font-semibold md:hidden">
        {mobileHeaderTitle(pathname)}
      </p>
    </>
  )
}

/** Barra superior: contexto de ruta, notificaciones y menú de usuario. */
export function AppTopbar({
  pathname,
  unreadCount,
  onOpenSearch,
}: {
  pathname: string
  unreadCount: number
  onOpenSearch: () => void
}) {
  return (
    <header
      className={cn(
        'sticky top-0 z-30 flex h-14 shrink-0 items-center gap-1 bg-background/95 px-2 backdrop-blur',
        'max-lg:top-[max(0.5rem,env(safe-area-inset-top))] max-lg:mx-4 max-lg:mt-[max(0.5rem,env(safe-area-inset-top))] max-lg:rounded-2xl max-lg:border max-lg:border-sidebar-border max-lg:shadow-xs',
        'md:gap-3 md:px-4 lg:h-17 lg:px-6 lg:pt-3 lg:after:pointer-events-none lg:after:absolute lg:after:inset-x-6 lg:after:-bottom-px lg:after:border-b lg:after:border-sidebar-border',
      )}
    >
      <MobileContext pathname={pathname} />
      <AppBreadcrumbs pathname={pathname} />
      <div className="ml-auto flex items-center gap-1.5">
        <SearchButton onOpenSearch={onOpenSearch} />
        <NotificationBell unreadCount={unreadCount} />
        <div className="hidden lg:block">
          <ThemeToggle />
        </div>
        <UserMenu />
      </div>
    </header>
  )
}
