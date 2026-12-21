-- Access media inventory, explicit per-node permissions and assignment
-- history. Access permissions do not inherit from parent nodes.

create table public.media_types (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint media_types_name_not_blank check (length(btrim(name)) > 0)
);

create unique index media_types_name_lower_key on public.media_types (lower(name));

create table public.access_media (
  id uuid primary key default gen_random_uuid(),
  media_type_id uuid not null references public.media_types (id) on delete restrict,
  identifier text,
  status text not null default 'available',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint access_media_identifier_not_blank check (
    identifier is null or length(btrim(identifier)) > 0
  ),
  constraint access_media_status_check check (
    status in ('available', 'assigned', 'delivered', 'blocked', 'retired')
  )
);

create unique index access_media_identifier_lower_key
  on public.access_media (lower(identifier))
  where identifier is not null;
create index access_media_media_type_id_idx
  on public.access_media (media_type_id);
create index access_media_status_idx on public.access_media (status);

create table public.media_access_permissions (
  media_id uuid not null references public.access_media (id) on delete cascade,
  location_node_id uuid not null references public.location_nodes (id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (media_id, location_node_id)
);

create index media_access_permissions_location_node_id_idx
  on public.media_access_permissions (location_node_id);

create table public.media_assignments (
  id uuid primary key default gen_random_uuid(),
  media_id uuid not null references public.access_media (id) on delete restrict,
  person_id uuid not null references public.personnel (id) on delete restrict,
  assigned_at timestamptz not null default now(),
  delivered_at timestamptz,
  ended_at timestamptz,
  end_reason text,
  created_at timestamptz not null default now(),
  constraint media_assignments_end_reason_check
    check (end_reason in ('returned', 'retired')),
  constraint media_assignments_end_consistency
    check ((ended_at is null) = (end_reason is null)),
  constraint media_assignments_delivered_before_end
    check (delivered_at is null or ended_at is null or delivered_at <= ended_at),
  constraint media_assignments_id_media_person_key unique (id, media_id, person_id)
);

create unique index media_assignments_active_media_key
  on public.media_assignments (media_id)
  where ended_at is null;
create index media_assignments_person_id_idx on public.media_assignments (person_id);

create function public.validate_media_access_permission() returns trigger
language plpgsql as $$
declare
  node_has_access boolean;
begin
  select has_access_control into node_has_access
  from public.location_nodes
  where id = new.location_node_id;

  if node_has_access is distinct from true then
    raise exception 'Access permissions require a node with access control';
  end if;

  return new;
end;
$$;

create function public.prevent_removing_node_access_control() returns trigger
language plpgsql as $$
begin
  if old.has_access_control and not new.has_access_control and exists (
    select 1
    from public.media_access_permissions
    where location_node_id = old.id
  ) then
    raise exception 'Cannot disable access control on a node with media permissions';
  end if;

  return new;
end;
$$;

create trigger media_types_set_updated_at
before update on public.media_types
for each row execute function public.set_updated_at();

create trigger access_media_set_updated_at
before update on public.access_media
for each row execute function public.set_updated_at();

create trigger media_access_permissions_validate
before insert or update of location_node_id on public.media_access_permissions
for each row execute function public.validate_media_access_permission();

create trigger location_nodes_keep_access_control
before update of has_access_control on public.location_nodes
for each row execute function public.prevent_removing_node_access_control();

grant select, insert, update, delete on public.media_types to nexa_app;
grant select, insert, update on public.access_media to nexa_app;
grant select, insert, delete on public.media_access_permissions to nexa_app;
grant select, insert, update on public.media_assignments to nexa_app;
grant execute on function public.validate_media_access_permission() to nexa_app;
grant execute on function public.prevent_removing_node_access_control() to nexa_app;
