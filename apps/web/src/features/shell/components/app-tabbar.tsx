import { Link } from '@tanstack/react-router'
import { EllipsisIcon } from 'lucide-react'
import { useState } from 'react'

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { useAuth } from '@/features/auth'
import { cn } from '@/lib/utils'
import { mobileTabs } from '../navigation'
import { AppSidebar } from './app-sidebar'

const tabBase =
  'relative flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-inset focus-visible:outline-none [&>svg]:size-5'

function MobileTab({
  item,
  onNavigate,
}: {
  item: ReturnType<typeof mobileTabs>[number]
  onNavigate: () => void
}) {
  const Icon = item.icon
  return (
    <Link
      to={item.to}
      onClick={onNavigate}
      activeOptions={{ exact: item.to === '/' }}
      activeProps={{
        className: cn(tabBase, 'bg-primary/10 font-semibold text-primary'),
      }}
      inactiveProps={{
        className: cn(
          tabBase,
          'text-sidebar-foreground/75 hover:bg-muted/60 hover:text-sidebar-foreground',
        ),
      }}
    >
      <Icon aria-hidden="true" />
      <span className="max-w-full truncate">{item.label}</span>
    </Link>
  )
}

/** Barra inferior móvil: tres destinos primarios por rol y hoja con el resto. */
export function AppTabbar({ unreadCount }: { unreadCount: number }) {
  const [moreOpen, setMoreOpen] = useState(false)
  const { can } = useAuth()
  const tabs = mobileTabs(can)

  return (
    <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
      <nav
        aria-label="Navegación principal"
        className="fixed inset-x-4 bottom-[calc(0.5rem+var(--app-safe-bottom))] z-40 flex items-stretch gap-1 rounded-2xl border border-sidebar-border bg-background/95 p-1 shadow-xs backdrop-blur lg:hidden"
      >
        {tabs.map((item) => (
          <MobileTab
            key={item.to}
            item={item}
            onNavigate={() => setMoreOpen(false)}
          />
        ))}
        <SheetTrigger
          className={cn(
            tabBase,
            'text-sidebar-foreground/75 hover:bg-muted/60 hover:text-sidebar-foreground',
          )}
        >
          <EllipsisIcon aria-hidden="true" />
          <span>Más</span>
        </SheetTrigger>
      </nav>
      <SheetContent
        aria-describedby={undefined}
        className="inset-x-4 bottom-[calc(0.5rem+var(--app-safe-bottom))] max-h-[85dvh] overflow-hidden border border-sidebar-border p-0"
      >
        <SheetHeader className="sr-only">
          <SheetTitle>Más</SheetTitle>
        </SheetHeader>
        <AppSidebar
          mobile
          unreadCount={unreadCount}
          onNavigate={() => setMoreOpen(false)}
          className="border-0 bg-transparent shadow-none"
        />
      </SheetContent>
    </Sheet>
  )
}
