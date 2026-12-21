-- Configurable roles over a fixed capability catalog and per-user scope.
-- users.role_id is nullable only for the bootstrap/transition; the server
-- assigns a role when creating accounts.

create table public.capabilities (
  code text primary key,
  description text not null,
  created_at timestamptz not null default now(),
  constraint capabilities_code_not_blank check (length(btrim(code)) > 0)
);

insert into public.capabilities (code, description) values
  ('users.view', 'View accounts'),
  ('users.manage', 'Create and manage accounts'),
  ('roles.view', 'View roles'),
  ('roles.manage', 'Create, modify and delete roles'),
  ('catalogs.view', 'View catalogs'),
  ('catalogs.manage', 'Manage catalogs'),
  ('structure.view', 'View physical and organizational structures'),
  ('structure.manage', 'Manage physical and organizational structures'),
  ('personnel.view', 'View personnel'),
  ('personnel.manage', 'Manage personnel and status changes'),
  ('media.view', 'View access media'),
  ('media.manage', 'Manage access media, assignments and permissions'),
  ('responsives.view', 'View responsivas'),
  ('responsives.manage', 'Register and manage responsivas'),
  ('tickets.view', 'View tickets'),
  ('tickets.create', 'Create tickets'),
  ('tickets.attend', 'Attend and resolve tickets'),
  ('audit.view', 'View audit log'),
  ('audit.purge', 'Purge audit events by period');

create table public.roles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint roles_name_not_blank check (length(btrim(name)) > 0)
);

create unique index roles_name_lower_key on public.roles (lower(name));

create table public.role_capabilities (
  role_id uuid not null references public.roles (id) on delete cascade,
  capability_code text not null references public.capabilities (code) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (role_id, capability_code)
);

create index role_capabilities_capability_code_idx
  on public.role_capabilities (capability_code);

alter table public.users
  add column role_id uuid references public.roles (id) on delete restrict;

comment on column public.users.role_id is
  'Nullable only for bootstrap/transition; the server assigns a role when creating accounts';

create index users_role_id_idx on public.users (role_id);

create table public.user_scope_assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  location_node_id uuid references public.location_nodes (id) on delete cascade,
  organizational_unit_id uuid references public.organizational_units (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint user_scope_assignments_one_target
    check ((location_node_id is not null) <> (organizational_unit_id is not null))
);

create index user_scope_assignments_user_id_idx
  on public.user_scope_assignments (user_id);
create unique index user_scope_assignments_location_key
  on public.user_scope_assignments (user_id, location_node_id)
  where location_node_id is not null;
create unique index user_scope_assignments_organizational_key
  on public.user_scope_assignments (user_id, organizational_unit_id)
  where organizational_unit_id is not null;

create trigger roles_set_updated_at
before update on public.roles
for each row execute function public.set_updated_at();

grant select on public.capabilities to nexa_app;
grant select, insert, update, delete on public.roles to nexa_app;
grant select, insert, update, delete on public.role_capabilities to nexa_app;
grant select, insert, update, delete on public.user_scope_assignments to nexa_app;
