-- Provisional access: reference media types per building, configurable
-- reasons catalog, temporary access passes (internal QR) and reception
-- entries with an immutable snapshot of the person's media status.

insert into public.capabilities (code, description) values
  ('provisional_access.view', 'View provisional access entries, metrics and reports'),
  ('provisional_access.register', 'Register provisional access entries and scan temporary passes'),
  ('provisional_access.manage', 'Generate and revoke temporary passes and correct provisional access entries');

create table public.building_reference_media_types (
  building_id uuid not null references public.buildings (id) on delete cascade,
  media_type_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (building_id, media_type_id),
  constraint building_reference_media_types_type_building_fkey
    foreign key (media_type_id, building_id)
    references public.media_type_buildings (media_type_id, building_id)
    on delete cascade
);

create index building_reference_media_types_media_type_id_idx
  on public.building_reference_media_types (media_type_id);

create table public.provisional_access_reasons (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sort_order integer,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint provisional_access_reasons_name_not_blank
    check (length(btrim(name)) > 0)
);

create unique index provisional_access_reasons_name_lower_key
  on public.provisional_access_reasons (lower(name));

insert into public.provisional_access_reasons (name, sort_order) values
  ('No se le ha entregado el medio', 1),
  ('Nuevo ingreso (trámite pendiente)', 2),
  ('Medio en proceso de emisión', 3),
  ('Reposición en proceso', 4),
  ('Olvidado en casa', 5),
  ('Olvidado en el área de trabajo', 6),
  ('Extraviado', 7),
  ('Robado', 8),
  ('Dañado', 9),
  ('No funciona', 10),
  ('En resguardo de Enlace Administrativo', 11),
  ('Bloqueado por Seguridad', 12),
  ('Olvidado en otro sitio', 13),
  ('No lo porta', 14),
  ('Cambio de área o nivel de acceso', 15),
  ('Otro', 16);

create trigger provisional_access_reasons_set_updated_at
before update on public.provisional_access_reasons
for each row execute function public.set_updated_at();

create table public.temporary_access_passes (
  id uuid primary key default gen_random_uuid(),
  token text not null,
  person_id uuid not null references public.personnel (id) on delete cascade,
  media_type_id uuid not null references public.media_types (id) on delete restrict,
  reason_id uuid not null references public.provisional_access_reasons (id) on delete restrict,
  created_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint temporary_access_passes_token_key unique (token),
  constraint temporary_access_passes_token_check
    check (token ~ '^[A-Za-z0-9_-]{40,128}$'),
  constraint temporary_access_passes_person_media_key
    unique (person_id, media_type_id)
);

create index temporary_access_passes_media_type_id_idx
  on public.temporary_access_passes (media_type_id);
create index temporary_access_passes_reason_id_idx
  on public.temporary_access_passes (reason_id);
create index temporary_access_passes_created_by_idx
  on public.temporary_access_passes (created_by);

create table public.provisional_access_entries (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.personnel (id) on delete restrict,
  building_id uuid not null references public.buildings (id) on delete restrict,
  media_type_id uuid references public.media_types (id) on delete restrict,
  reason_id uuid not null references public.provisional_access_reasons (id) on delete restrict,
  comments text,
  status_at_registration text not null,
  temporary_access_pass_id uuid references public.temporary_access_passes (id) on delete set null,
  recorded_by uuid not null references public.users (id) on delete restrict,
  recorded_at timestamptz not null default now(),
  constraint provisional_access_entries_status_check check (
    status_at_registration in (
      'without_media',
      'in_process',
      'pending_delivery',
      'delivered',
      'blocked'
    )
  ),
  constraint provisional_access_entries_comments_not_blank
    check (comments is null or length(btrim(comments)) > 0)
);

create index provisional_access_entries_person_id_idx
  on public.provisional_access_entries (person_id);
create index provisional_access_entries_building_id_idx
  on public.provisional_access_entries (building_id);
create index provisional_access_entries_media_type_id_idx
  on public.provisional_access_entries (media_type_id);
create index provisional_access_entries_reason_id_idx
  on public.provisional_access_entries (reason_id);
create index provisional_access_entries_recorded_at_idx
  on public.provisional_access_entries (recorded_at desc);
create index provisional_access_entries_recorded_by_idx
  on public.provisional_access_entries (recorded_by);
create index provisional_access_entries_pass_id_idx
  on public.provisional_access_entries (temporary_access_pass_id)
  where temporary_access_pass_id is not null;

grant select, insert, delete on public.building_reference_media_types to nexa_app;
grant select, insert, update, delete on public.provisional_access_reasons to nexa_app;
grant select, insert, delete on public.temporary_access_passes to nexa_app;
grant select, insert, update, delete on public.provisional_access_entries to nexa_app;
