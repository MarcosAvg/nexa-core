-- Named schedule catalog with preset workdays. Personnel references one
-- schedule instead of choosing arbitrary days per person. Start/end times
-- remain on each personnel record.

create table public.schedules (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  days smallint[] not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint schedules_name_not_blank check (length(btrim(name)) > 0),
  constraint schedules_days_valid check (
    cardinality(days) between 1 and 7
    and days <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]
  )
);

create unique index schedules_name_lower_key
  on public.schedules (lower(name));

create trigger schedules_set_updated_at
before update on public.schedules
for each row execute function public.set_updated_at();

-- Backfill one schedule per distinct set of days already assigned to people.
insert into public.schedules (name, days)
select
  case days
    when array[1, 2, 3, 4, 5]::smallint[] then 'Lunes a viernes'
    when array[1, 2, 3, 4, 5, 6]::smallint[] then 'Lunes a sábado'
    when array[1, 2, 3, 4, 5, 6, 7]::smallint[] then 'Todos los días'
    else 'Horario ' || array_to_string(days, ', ')
  end,
  days
from (
  select array_agg(d.day_of_week order by d.day_of_week) as days
  from public.personnel_schedule_days d
  group by d.personnel_id
) patterns
group by days;

alter table public.personnel
  add column schedule_id uuid references public.schedules (id) on delete restrict;

update public.personnel p
set schedule_id = s.id
from (
  select d.personnel_id,
    array_agg(d.day_of_week order by d.day_of_week) as days
  from public.personnel_schedule_days d
  group by d.personnel_id
) person_days
join public.schedules s on s.days = person_days.days
where p.id = person_days.personnel_id;

drop table public.personnel_schedule_days;

create index personnel_schedule_id_idx on public.personnel (schedule_id);

grant select, insert, update, delete on public.schedules to nexa_app;
