-- Profile access belongs to the person; media types define where a kind of
-- media can be used. Effective access is derived from both.

create table public.person_access_nodes (
  person_id uuid not null references public.personnel (id) on delete cascade,
  location_node_id uuid not null references public.location_nodes (id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (person_id, location_node_id)
);

create index person_access_nodes_location_node_id_idx
  on public.person_access_nodes (location_node_id);

create table public.media_type_access_nodes (
  media_type_id uuid not null references public.media_types (id) on delete cascade,
  location_node_id uuid not null references public.location_nodes (id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (media_type_id, location_node_id)
);

create index media_type_access_nodes_location_node_id_idx
  on public.media_type_access_nodes (location_node_id);

create function public.validate_access_node() returns trigger
language plpgsql as $$
declare
  node_has_access boolean;
begin
  select has_access_control into node_has_access
  from public.location_nodes
  where id = new.location_node_id;

  if node_has_access is distinct from true then
    raise exception 'Access requires a node with access control';
  end if;

  return new;
end;
$$;

create trigger person_access_nodes_validate
before insert or update of location_node_id on public.person_access_nodes
for each row execute function public.validate_access_node();

create trigger media_type_access_nodes_validate
before insert or update of location_node_id on public.media_type_access_nodes
for each row execute function public.validate_access_node();

create or replace function public.prevent_removing_node_access_control() returns trigger
language plpgsql as $$
begin
  if old.has_access_control and not new.has_access_control and (
    exists (
      select 1 from public.person_access_nodes
      where location_node_id = old.id
    )
    or exists (
      select 1 from public.media_type_access_nodes
      where location_node_id = old.id
    )
  ) then
    raise exception 'Cannot disable access control on a node with access configuration';
  end if;

  return new;
end;
$$;

-- Seed type scopes from every permission previously configured on their media.
insert into public.media_type_access_nodes (media_type_id, location_node_id)
select distinct m.media_type_id, p.location_node_id
from public.access_media m
join public.media_access_permissions p on p.media_id = m.id;

-- Preserve the intended access of people with active assignments, including
-- assigned media not yet delivered; effective access still requires delivery.
insert into public.person_access_nodes (person_id, location_node_id)
select distinct ma.person_id, p.location_node_id
from public.media_assignments ma
join public.media_access_permissions p on p.media_id = ma.media_id
where ma.ended_at is null;

drop table public.media_access_permissions;
drop function public.validate_media_access_permission();

grant select, insert, delete on public.person_access_nodes to nexa_app;
grant select, insert, delete on public.media_type_access_nodes to nexa_app;
grant execute on function public.validate_access_node() to nexa_app;
grant execute on function public.prevent_removing_node_access_control() to nexa_app;
