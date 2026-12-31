-- A media type now declares the concrete floors and special accesses it can
-- grant in each applicable building. Person special accesses are grouped by
-- media type just like floor accesses.

alter table public.media_types drop column has_floors;

create table public.media_type_floors (
  media_type_id uuid not null references public.media_types (id) on delete cascade,
  floor_id uuid not null references public.floors (id) on delete restrict,
  primary key (media_type_id, floor_id)
);

create index media_type_floors_floor_id_idx
  on public.media_type_floors (floor_id);

create table public.media_type_special_accesses (
  media_type_id uuid not null references public.media_types (id) on delete cascade,
  special_access_id uuid not null references public.special_accesses (id) on delete restrict,
  primary key (media_type_id, special_access_id)
);

create index media_type_special_accesses_special_id_idx
  on public.media_type_special_accesses (special_access_id);

drop table public.person_special_access;

create table public.person_special_access (
  person_id uuid not null references public.personnel (id) on delete cascade,
  special_access_id uuid not null references public.special_accesses (id) on delete restrict,
  media_type_id uuid not null references public.media_types (id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (person_id, special_access_id, media_type_id)
);

create index person_special_access_special_id_idx
  on public.person_special_access (special_access_id);
create index person_special_access_media_type_id_idx
  on public.person_special_access (media_type_id);

create or replace function public.validate_person_floor_access() returns trigger
language plpgsql as $$
begin
  if not exists (
    select 1
    from public.floors f
    join public.media_type_buildings mtb
      on mtb.building_id = f.building_id and mtb.media_type_id = new.media_type_id
    join public.media_type_floors mtf
      on mtf.floor_id = f.id and mtf.media_type_id = new.media_type_id
    where f.id = new.floor_id
  ) then
    raise exception 'Media type does not apply to the floor building';
  end if;
  return new;
end;
$$;

create function public.validate_person_special_access() returns trigger
language plpgsql as $$
begin
  if not exists (
    select 1
    from public.special_accesses sa
    join public.media_type_buildings mtb
      on mtb.building_id = sa.building_id and mtb.media_type_id = new.media_type_id
    join public.media_type_special_accesses mts
      on mts.special_access_id = sa.id and mts.media_type_id = new.media_type_id
    where sa.id = new.special_access_id
  ) then
    raise exception 'Media type does not apply to the special access building';
  end if;
  return new;
end;
$$;

create trigger person_special_access_validate
before insert or update of special_access_id, media_type_id on public.person_special_access
for each row execute function public.validate_person_special_access();

grant select, insert, delete on public.media_type_floors to nexa_app;
grant select, insert, delete on public.media_type_special_accesses to nexa_app;
grant select, insert, delete on public.person_special_access to nexa_app;
grant execute on function public.validate_person_special_access() to nexa_app;
