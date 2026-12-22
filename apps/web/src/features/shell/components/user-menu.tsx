import { ChevronDownIcon, LogOutIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAuth } from '@/features/auth'

function initialsOf(name: string | undefined): string {
  if (!name) return '?'
  const words = name.trim().split(/\s+/).filter(Boolean)
  return words
    .slice(0, 2)
    .map((word) => word[0]?.toLocaleUpperCase('es-MX') ?? '')
    .join('')
}

/** Menú de usuario en la barra superior: identidad y cierre de sesión. */
export function UserMenu() {
  const { user, signOut } = useAuth()
  const fullName = user?.fullName ?? 'Cuenta'
  const roleName = user?.roleName ?? 'Sin rol'

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          className="size-11 gap-0 px-0 font-semibold lg:h-9 lg:w-auto lg:gap-2 lg:px-2.5 lg:font-medium"
          aria-label="Menú de usuario"
        >
          <span
            aria-hidden="true"
            className="inline-flex size-8 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary lg:hidden"
          >
            {initialsOf(user?.fullName)}
          </span>
          <span className="hidden max-w-40 truncate lg:inline">{fullName}</span>
          <ChevronDownIcon
            aria-hidden="true"
            className="hidden size-4 text-muted-foreground lg:block"
          />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="flex flex-col gap-0.5">
          <span className="truncate font-medium">{fullName}</span>
          <span className="truncate text-xs font-normal text-muted-foreground">
            {roleName}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void signOut()}>
          <LogOutIcon aria-hidden="true" />
          Salir
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
