-- Provisional access entries may represent an external visitor without a
-- personnel record, and always capture the complete location (building + floor).

alter table public.provisional_access_entries
  alter column person_id drop not null,
  add column floor_id uuid,
  add column external_first_name text,
  add column external_last_name text,
  add column external_employee_number text,
  add column external_organizational_unit_id uuid
    references public.organizational_units (id) on delete restrict;

alter table public.provisional_access_entries
  add constraint provisional_access_entries_floor_fkey
    foreign key (floor_id, building_id)
    references public.floors (id, building_id) on delete restrict,
  add constraint provisional_access_entries_person_or_external_check check (
    (
      person_id is not null
      and external_first_name is null
      and external_last_name is null
      and external_employee_number is null
      and external_organizational_unit_id is null
    ) or (
      person_id is null
      and external_first_name is not null
      and length(btrim(external_first_name)) > 0
      and external_last_name is not null
      and length(btrim(external_last_name)) > 0
      and external_organizational_unit_id is not null
    )
  ),
  add constraint provisional_access_entries_external_employee_not_blank
    check (
      external_employee_number is null
      or length(btrim(external_employee_number)) > 0
    );

create index provisional_access_entries_floor_id_idx
  on public.provisional_access_entries (floor_id)
  where floor_id is not null;

create index provisional_access_entries_external_unit_id_idx
  on public.provisional_access_entries (external_organizational_unit_id)
  where external_organizational_unit_id is not null;
