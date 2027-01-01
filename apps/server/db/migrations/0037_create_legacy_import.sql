-- Temporary in-app migration workspace from the previous Nexa instance.
-- Everything in this schema, plus the legacy_import.manage capability, is
-- meant to be removed once the migration is complete.

create schema legacy_import;

create table legacy_import.state (
  id boolean primary key default true,
  status text not null default 'idle',
  snapshot_at timestamptz,
  snapshot_by uuid references public.users (id) on delete set null,
  completed_at timestamptz,
  report jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint legacy_import_state_single_row check (id),
  constraint legacy_import_state_status_check check (
    status in ('idle', 'snapshot_ready', 'importing', 'completed')
  )
);

insert into legacy_import.state (id) values (true);

create table legacy_import.snapshots (
  table_name text not null,
  source_id text not null,
  data jsonb not null,
  primary key (table_name, source_id)
);

create table legacy_import.conflicts (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null,
  source_id text not null,
  code text not null,
  severity text not null default 'blocking',
  message text not null,
  context jsonb not null default '{}'::jsonb,
  suggested jsonb,
  resolution jsonb,
  status text not null default 'pending',
  resolved_by uuid references public.users (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  constraint legacy_import_conflicts_status_check check (
    status in ('pending', 'resolved', 'skipped')
  ),
  constraint legacy_import_conflicts_unique unique (entity_type, source_id, code)
);

create index legacy_import_conflicts_status_idx
  on legacy_import.conflicts (status, entity_type);

create table legacy_import.id_map (
  source_table text not null,
  source_id text not null,
  target_table text not null,
  target_id text not null,
  primary key (source_table, source_id, target_table)
);

create table legacy_import.step_runs (
  step text primary key,
  status text not null default 'pending',
  processed integer not null default 0,
  total integer not null default 0,
  details jsonb not null default '{}'::jsonb,
  started_at timestamptz,
  finished_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint legacy_import_step_runs_status_check check (
    status in ('pending', 'running', 'completed', 'failed')
  )
);

grant usage on schema legacy_import to nexa_app;
grant select, insert, update, delete on all tables in schema legacy_import to nexa_app;

insert into public.capabilities (code, description)
values (
  'legacy_import.manage',
  'Run and resolve the temporary legacy data import'
)
on conflict (code) do nothing;

insert into public.role_capabilities (role_id, capability_code)
select r.id, 'legacy_import.manage'
from public.roles r
where exists (
  select 1 from public.role_capabilities a
  where a.role_id = r.id and a.capability_code = 'users.manage'
)
and exists (
  select 1 from public.role_capabilities b
  where b.role_id = r.id and b.capability_code = 'roles.manage'
)
on conflict do nothing;
