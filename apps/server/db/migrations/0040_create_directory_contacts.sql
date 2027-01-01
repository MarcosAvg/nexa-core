-- Membership list for the contact directory. It deliberately stores only the
-- link to existing personnel; contact data and location live in personnel.

create table public.directory_contacts (
  person_id uuid primary key references public.personnel (id) on delete cascade,
  created_at timestamptz not null default now()
);

grant select, insert, delete on public.directory_contacts to nexa_app;
