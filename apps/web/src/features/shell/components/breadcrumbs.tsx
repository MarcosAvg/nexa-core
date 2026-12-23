import { Link } from '@tanstack/react-router'
import { ChevronRightIcon } from 'lucide-react'

import { breadcrumbTrail } from '../navigation'

/** Migas de pan de la ruta activa, visibles en escritorio. */
export function AppBreadcrumbs({ pathname }: { pathname: string }) {
  const crumbs = breadcrumbTrail(pathname)
  if (crumbs.length === 0) return null

  return (
    <nav aria-label="Ruta" className="hidden min-w-0 md:block">
      <ol className="flex items-center gap-1.5 text-sm">
        {crumbs.map((crumb, index) => {
          const isLast = index === crumbs.length - 1
          return (
            <li
              key={`${crumb.label}-${index}`}
              className="flex min-w-0 items-center gap-1.5"
            >
              {index > 0 ? (
                <ChevronRightIcon
                  aria-hidden="true"
                  className="size-3.5 shrink-0 text-muted-foreground"
                />
              ) : null}
              {crumb.to && !isLast ? (
                <Link
                  to={crumb.to}
                  className="text-muted-foreground hover:text-foreground"
                >
                  {crumb.label}
                </Link>
              ) : (
                <span className="truncate font-medium text-foreground">
                  {crumb.label}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
