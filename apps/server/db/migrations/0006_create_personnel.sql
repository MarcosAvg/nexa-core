-- Personnel inventory records. Access situation and in-process indicators are
-- derived later from media, permissions and tickets; they are not stored here.

create table public.personnel (
  id uuid primary key default gen_random_uuid(),
  first_name text not null,
  last_name text not null,
  employee_number text,
  organizational_unit_id uuid not null references public.organizational_units (id) on delete restrict,
  area_team text not null,
  position text not null,
  building_node_id uuid not null references public.location_nodes (id) on delete restrict,
  base_floor_node_id uuid not null references public.location_nodes (id) on delete restrict,
  schedule_start_time time not null,
  schedule_end_time time not null,
  administrative_status text not null default 'active',
  user_id uuid unique references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint personnel_first_name_not_blank check (length(btrim(first_name)) > 0),
  constraint personnel_last_name_not_blank check (length(btrim(last_name)) > 0),
  constraint personnel_employee_number_not_blank check (
    employee_number is null or length(btrim(employee_number)) > 0
  ),
  constraint personnel_area_team_not_blank check (length(btrim(area_team)) > 0),
  constraint personnel_position_not_blank check (length(btrim(position)) > 0),
  constraint personnel_schedule_time_order check (schedule_end_time > schedule_start_time),
  constraint personnel_administrative_status_check
    check (administrative_status in ('active', 'blocked', 'terminated'))
);

create index personnel_organizational_unit_id_idx
  on public.personnel (organizational_unit_id);
create index personnel_building_node_id_idx on public.personnel (building_node_id);
create index personnel_base_floor_node_id_idx on public.personnel (base_floor_node_id);
create index personnel_administrative_status_idx
  on public.personnel (administrative_status);

-- ISO day of week: 1 = Monday ... 7 = Sunday.
create table public.personnel_schedule_days (
  personnel_id uuid not null references public.personnel (id) on delete cascade,
  day_of_week smallint not null,
  primary key (personnel_id, day_of_week),
  constraint personnel_schedule_days_day_check check (day_of_week between 1 and 7)
);

create function public.validate_personnel_location() returns trigger
language plpgsql as $$
declare
  building_kind text;
  floor_kind text;
begin
  select t.semantic_kind into building_kind
  from public.location_nodes n
  join public.location_node_types t on t.id = n.node_type_id
  where n.id = new.building_node_id;

  if building_kind is distinct from 'building' then
    raise exception 'Personnel building must be a building node';
  end if;

  select t.semantic_kind into floor_kind
  from public.location_nodes n
  join public.location_node_types t on t.id = n.node_type_id
  where n.id = new.base_floor_node_id;

  if floor_kind is distinct from 'floor' then
    raise exception 'Personnel base floor must be a floor node';
  end if;

  if not exists (
    with recursive ancestors as (
      select id, parent_id
      from public.location_nodes
      where id = new.base_floor_node_id
      union
      select n.id, n.parent_id
      from public.location_nodes n
      join ancestors a on n.id = a.parent_id
    )
    select 1 from ancestors where id = new.building_node_id
  ) then
    raise exception 'Personnel base floor must belong to the building';
  end if;

  return new;
end;
$$;

create trigger personnel_set_updated_at
before update on public.personnel
for each row execute function public.set_updated_at();

create trigger personnel_validate_location
before insert or update of building_node_id, base_floor_node_id on public.personnel
for each row execute function public.validate_personnel_location();

grant select, insert, update, delete on public.personnel to nexa_app;
grant select, insert, update, delete on public.personnel_schedule_days to nexa_app;
grant execute on function public.validate_personnel_location() to nexa_app;
