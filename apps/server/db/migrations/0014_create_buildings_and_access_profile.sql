-- Buildings own their floors and special accesses. Access permissions belong
-- to the person profile and are grouped by media type; media items are only
-- credentials linked through assignments.

create table public.buildings (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sort_order integer,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint buildings_name_not_blank check (length(btrim(name)) > 0)
);

create unique index buildings_name_lower_key on public.buildings (lower(name));

create table public.floors (
  id uuid primary key default gen_random_uuid(),
  building_id uuid not null references public.buildings (id) on delete restrict,
  name text not null,
  sort_order integer,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint floors_name_not_blank check (length(btrim(name)) > 0),
  constraint floors_id_building_key unique (id, building_id)
);

create unique index floors_building_name_lower_key
  on public.floors (building_id, lower(name));

create table public.special_accesses (
  id uuid primary key default gen_random_uuid(),
  building_id uuid not null references public.buildings (id) on delete restrict,
  name text not null,
  sort_order integer,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint special_accesses_name_not_blank check (length(btrim(name)) > 0)
);

create unique index special_accesses_building_name_lower_key
  on public.special_accesses (building_id, lower(name));
create index special_accesses_building_id_idx
  on public.special_accesses (building_id);

-- Preserve identifiers from the former physical tree.
insert into public.buildings (id, name, is_active, created_at, updated_at)
select n.id, n.name, n.is_active, n.created_at, n.updated_at
from public.location_nodes n
join public.location_node_types t on t.id = n.node_type_id
where t.semantic_kind = 'building';

insert into public.floors (
  id, building_id, name, is_active, created_at, updated_at
)
select n.id, n.parent_id, n.name, n.is_active, n.created_at, n.updated_at
from public.location_nodes n
join public.location_node_types t on t.id = n.node_type_id
where t.semantic_kind = 'floor' and n.parent_id is not null;

insert into public.special_accesses (
  id, building_id, name, is_active, created_at, updated_at
)
select n.id, n.parent_id, n.name, n.is_active, n.created_at, n.updated_at
from public.location_nodes n
join public.location_node_types t on t.id = n.node_type_id
where t.semantic_kind = 'special_access' and n.parent_id is not null;

alter table public.media_types
  add column has_floors boolean not null default true,
  add column requires_programming boolean not null default false,
  add column requires_responsiva boolean not null default true,
  add column requires_identifier boolean not null default false;

create table public.media_type_buildings (
  media_type_id uuid not null references public.media_types (id) on delete cascade,
  building_id uuid not null references public.buildings (id) on delete restrict,
  primary key (media_type_id, building_id)
);

create index media_type_buildings_building_id_idx
  on public.media_type_buildings (building_id);

-- Infer each type's buildings from the nodes previously configured on it.
with recursive ancestors as (
  select mta.media_type_id, n.id as node_id, n.parent_id
  from public.media_type_access_nodes mta
  join public.location_nodes n on n.id = mta.location_node_id
  union all
  select a.media_type_id, p.id, p.parent_id
  from ancestors a
  join public.location_nodes p on p.id = a.parent_id
)
insert into public.media_type_buildings (media_type_id, building_id)
select distinct a.media_type_id, a.node_id
from ancestors a
join public.location_node_types t
  on t.id = (select node_type_id from public.location_nodes where id = a.node_id)
where t.semantic_kind = 'building';

update public.media_types mt
set has_floors = exists (
  select 1
  from public.media_type_access_nodes mta
  join public.location_nodes n on n.id = mta.location_node_id
  join public.location_node_types t on t.id = n.node_type_id
  where mta.media_type_id = mt.id and t.semantic_kind = 'floor'
);

create table public.person_floor_access (
  person_id uuid not null references public.personnel (id) on delete cascade,
  floor_id uuid not null references public.floors (id) on delete restrict,
  media_type_id uuid not null references public.media_types (id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (person_id, floor_id, media_type_id)
);

create index person_floor_access_floor_id_idx
  on public.person_floor_access (floor_id);
create index person_floor_access_media_type_id_idx
  on public.person_floor_access (media_type_id);

create table public.person_special_access (
  person_id uuid not null references public.personnel (id) on delete cascade,
  special_access_id uuid not null references public.special_accesses (id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (person_id, special_access_id)
);

create index person_special_access_special_id_idx
  on public.person_special_access (special_access_id);

-- Preserve floors that the person had both in their profile and inside a type
-- scope used by one of their active assignments.
insert into public.person_floor_access (person_id, floor_id, media_type_id)
select distinct pa.person_id, n.id, am.media_type_id
from public.person_access_nodes pa
join public.location_nodes n on n.id = pa.location_node_id
join public.location_node_types t on t.id = n.node_type_id
join public.media_assignments ma
  on ma.person_id = pa.person_id and ma.ended_at is null
join public.access_media am on am.id = ma.media_id
where t.semantic_kind = 'floor'
  and exists (
    select 1 from public.media_type_access_nodes mta
    where mta.media_type_id = am.media_type_id
      and mta.location_node_id = n.id
  );

insert into public.person_special_access (person_id, special_access_id)
select distinct pa.person_id, pa.location_node_id
from public.person_access_nodes pa
join public.location_nodes n on n.id = pa.location_node_id
join public.location_node_types t on t.id = n.node_type_id
where t.semantic_kind = 'special_access';

alter table public.media_assignments
  add column programmed_at timestamptz;

-- Preserve existing personnel administrative location with composite integrity.
alter table public.personnel
  drop constraint personnel_building_node_id_fkey,
  drop constraint personnel_base_floor_node_id_fkey;

drop trigger personnel_validate_location on public.personnel;
drop function public.validate_personnel_location();

alter table public.personnel
  rename column building_node_id to building_id;

alter table public.personnel
  rename column base_floor_node_id to base_floor_id;

alter table public.personnel
  add constraint personnel_building_id_fkey
    foreign key (building_id) references public.buildings (id) on delete restrict,
  add constraint personnel_base_floor_building_fkey
    foreign key (base_floor_id, building_id)
    references public.floors (id, building_id) on delete restrict;

-- Management scope is simplified to whole buildings.
create table public.user_scope_assignments_new (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  building_id uuid references public.buildings (id) on delete cascade,
  organizational_unit_id uuid references public.organizational_units (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint user_scope_assignments_one_target
    check ((building_id is not null) <> (organizational_unit_id is not null))
);

insert into public.user_scope_assignments_new (
  user_id, building_id, organizational_unit_id
)
select user_id, null, organizational_unit_id
from public.user_scope_assignments
where organizational_unit_id is not null;

with recursive ancestors as (
  select usa.id as assignment_id, usa.user_id, n.id as node_id, n.parent_id
  from public.user_scope_assignments usa
  join public.location_nodes n on n.id = usa.location_node_id
  union all
  select a.assignment_id, a.user_id, p.id, p.parent_id
  from ancestors a
  join public.location_nodes p on p.id = a.parent_id
)
insert into public.user_scope_assignments_new (user_id, building_id)
select distinct
  a.user_id,
  a.node_id
from ancestors a
join public.location_nodes n on n.id = a.node_id
join public.location_node_types t on t.id = n.node_type_id
where t.semantic_kind = 'building';

drop table public.user_scope_assignments;
alter table public.user_scope_assignments_new rename to user_scope_assignments;

create index user_scope_assignments_user_id_idx
  on public.user_scope_assignments (user_id);
create unique index user_scope_assignments_building_key
  on public.user_scope_assignments (user_id, building_id)
  where building_id is not null;
create unique index user_scope_assignments_organizational_key
  on public.user_scope_assignments (user_id, organizational_unit_id)
  where organizational_unit_id is not null;

create or replace function public.validate_delivered_media() returns trigger
language plpgsql as $$
begin
  if new.status = 'delivered'
    and (tg_op = 'INSERT' or old.status is distinct from 'delivered') then
    if exists (
      select 1
      from public.media_assignments ma
      join public.media_types mt on mt.id = new.media_type_id
      where ma.media_id = new.id
        and ma.ended_at is null
        and ma.delivered_at is not null
        and not mt.requires_responsiva
    ) then
      return new;
    end if;
    if not exists (
      select 1
      from public.signed_documents sd
      join public.media_assignments ma on ma.id = sd.assignment_id
      where ma.media_id = new.id
        and ma.ended_at is null
    ) then
      raise exception 'Delivered media requires a signed document for the active assignment';
    end if;
  end if;
  return new;
end;
$$;

create function public.validate_person_floor_access() returns trigger
language plpgsql as $$
declare
  building uuid;
  type_has_floors boolean;
begin
  select f.building_id into building
  from public.floors f where f.id = new.floor_id;

  select mt.has_floors into type_has_floors
  from public.media_types mt where mt.id = new.media_type_id;

  if type_has_floors is distinct from true or not exists (
    select 1 from public.media_type_buildings mtb
    where mtb.media_type_id = new.media_type_id
      and mtb.building_id = building
  ) then
    raise exception 'Media type does not apply to the floor building';
  end if;

  return new;
end;
$$;

create trigger person_floor_access_validate
before insert or update of floor_id, media_type_id on public.person_floor_access
for each row execute function public.validate_person_floor_access();

create trigger buildings_set_updated_at before update on public.buildings
for each row execute function public.set_updated_at();
create trigger floors_set_updated_at before update on public.floors
for each row execute function public.set_updated_at();
create trigger special_accesses_set_updated_at before update on public.special_accesses
for each row execute function public.set_updated_at();

grant select, insert, update, delete on public.buildings to nexa_app;
grant select, insert, update, delete on public.floors to nexa_app;
grant select, insert, update, delete on public.special_accesses to nexa_app;
grant select, insert, delete on public.media_type_buildings to nexa_app;
grant select, insert, delete on public.person_floor_access to nexa_app;
grant select, insert, delete on public.person_special_access to nexa_app;
grant execute on function public.validate_person_floor_access() to nexa_app;

drop table public.person_access_nodes;
drop table public.media_type_access_nodes;
drop table public.location_nodes cascade;
drop table public.location_node_types;
drop function public.validate_location_node();
drop function public.validate_access_node();
drop function public.prevent_removing_node_access_control();

revoke all on public.user_scope_assignments from nexa_app;
grant select, insert, update, delete on public.user_scope_assignments to nexa_app;
