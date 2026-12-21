-- Organizational structure for personnel assignment, separate from physical
-- locations. Types and labels are configurable per instance.

create table public.organizational_unit_types (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint organizational_unit_types_name_not_blank check (length(btrim(name)) > 0)
);

create unique index organizational_unit_types_name_lower_key
  on public.organizational_unit_types (lower(name));

create table public.organizational_units (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.organizational_units (id) on delete restrict,
  unit_type_id uuid not null references public.organizational_unit_types (id) on delete restrict,
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint organizational_units_name_not_blank check (length(btrim(name)) > 0),
  constraint organizational_units_parent_not_self
    check (parent_id is null or parent_id <> id)
);

create index organizational_units_parent_id_idx
  on public.organizational_units (parent_id);
create index organizational_units_unit_type_id_idx
  on public.organizational_units (unit_type_id);

create function public.validate_organizational_unit() returns trigger
language plpgsql as $$
begin
  if new.parent_id is not null and exists (
    with recursive ancestors as (
      select id, parent_id
      from public.organizational_units
      where id = new.parent_id
      union
      select u.id, u.parent_id
      from public.organizational_units u
      join ancestors a on u.id = a.parent_id
    )
    select 1 from ancestors where id = new.id
  ) then
    raise exception 'Organizational hierarchy cannot contain cycles';
  end if;

  return new;
end;
$$;

create trigger organizational_unit_types_set_updated_at
before update on public.organizational_unit_types
for each row execute function public.set_updated_at();

create trigger organizational_units_set_updated_at
before update on public.organizational_units
for each row execute function public.set_updated_at();

create trigger organizational_units_validate
before insert or update of parent_id on public.organizational_units
for each row execute function public.validate_organizational_unit();

grant select, insert, update, delete on public.organizational_unit_types to nexa_app;
grant select, insert, update, delete on public.organizational_units to nexa_app;
grant execute on function public.validate_organizational_unit() to nexa_app;
