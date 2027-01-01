import { Link } from '@tanstack/react-router'
import { CreditCard, Users } from 'lucide-react'

import type { Media } from '@/features/media'
import type { Personnel } from '@/features/personnel'

import type { NavItem } from '../navigation'

function SectionTitle({ children }: { children: string }) {
  return (
    <h3 className="px-2 pt-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
      {children}
    </h3>
  )
}

function PersonButton({
  person,
  onPerson,
}: {
  person: Personnel
  onPerson: (id: string) => void
}) {
  return (
    <button
      type="button"
      className="flex min-h-11 w-full items-start gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      onClick={() => onPerson(person.id)}
    >
      <Users
        aria-hidden="true"
        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
      />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate font-medium">
          {person.firstName} {person.lastName}
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {person.employeeNumber ?? 'Sin número'} ·{' '}
          {person.email ?? 'Sin correo'}
        </span>
      </span>
    </button>
  )
}

function MediaButton({
  media,
  onMedia,
}: {
  media: Media
  onMedia: (id: string) => void
}) {
  return (
    <button
      type="button"
      className="flex min-h-11 w-full items-start gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      onClick={() => onMedia(media.id)}
    >
      <CreditCard
        aria-hidden="true"
        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
      />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate font-medium">
          {media.mediaTypeName} · {media.identifier ?? 'Sin folio'}
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {media.assignedPersonName ?? 'Sin asignar'}
        </span>
      </span>
    </button>
  )
}

function ModulesSection({
  modules,
  onSelectModule,
}: {
  modules: NavItem[]
  onSelectModule: () => void
}) {
  if (modules.length === 0) return null
  return (
    <section aria-label="Módulos">
      <SectionTitle>Módulos</SectionTitle>
      {modules.map((item) => {
        const Icon = item.icon
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onSelectModule}
            className="flex min-h-11 items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Icon aria-hidden="true" className="size-4 text-muted-foreground" />
            <span>{item.label}</span>
          </Link>
        )
      })}
    </section>
  )
}

function PeopleSection({
  personnel,
  onPerson,
}: {
  personnel: Personnel[]
  onPerson: (id: string) => void
}) {
  if (personnel.length === 0) return null
  return (
    <section aria-label="Personal">
      <SectionTitle>Personal</SectionTitle>
      {personnel.map((person) => (
        <PersonButton key={person.id} person={person} onPerson={onPerson} />
      ))}
    </section>
  )
}

function MediaSection({
  media,
  onMedia,
}: {
  media: Media[]
  onMedia: (id: string) => void
}) {
  if (media.length === 0) return null
  return (
    <section aria-label="Medios">
      <SectionTitle>Medios</SectionTitle>
      {media.map((item) => (
        <MediaButton key={item.id} media={item} onMedia={onMedia} />
      ))}
    </section>
  )
}

export function GlobalSearchSections({
  modules,
  personnel,
  media,
  loading,
  error,
  term,
  onSelectModule,
  onPerson,
  onMedia,
}: {
  modules: NavItem[]
  personnel: Personnel[]
  media: Media[]
  loading: boolean
  error: unknown
  term: string
  onSelectModule: () => void
  onPerson: (id: string) => void
  onMedia: (id: string) => void
}) {
  const empty =
    modules.length === 0 && personnel.length === 0 && media.length === 0
  const showEmpty = empty && !loading && !error
  return (
    <div className="flex flex-col">
      {loading ? (
        <p role="status" className="px-2 py-2 text-sm text-muted-foreground">
          Buscando…
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="px-2 py-2 text-sm text-destructive">
          No se pudieron completar todas las búsquedas.
        </p>
      ) : null}
      <ModulesSection modules={modules} onSelectModule={onSelectModule} />
      <PeopleSection personnel={personnel} onPerson={onPerson} />
      <MediaSection media={media} onMedia={onMedia} />
      {showEmpty ? (
        <p
          role="status"
          className="px-2 py-6 text-center text-sm text-muted-foreground"
        >
          Sin resultados para “{term}”.
        </p>
      ) : null}
    </div>
  )
}
