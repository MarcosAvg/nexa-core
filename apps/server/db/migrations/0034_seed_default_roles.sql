-- Default roles available in clean deployments. Only creates missing roles by
-- case-insensitive name and leaves existing roles/capabilities untouched.

with seed(name, description, capabilities) as (
  values
    (
      'Gestor de accesos',
      'Gestiona personal, medios y tiquets de su alcance.',
      array[
        'catalogs.view',
        'structure.view',
        'personnel.view',
        'personnel.manage',
        'media.view',
        'media.manage',
        'responsives.view',
        'responsives.manage',
        'tickets.view',
        'tickets.create',
        'tickets.attend'
      ]::text[]
    ),
    (
      'Operador de tiquets',
      'Atiende tiquets y gestiona personal y medios de su alcance.',
      array[
        'structure.view',
        'personnel.view',
        'personnel.manage',
        'media.view',
        'media.manage',
        'tickets.view',
        'tickets.create',
        'tickets.attend'
      ]::text[]
    ),
    (
      'Consulta',
      'Solo lectura de inventario, tiquets y auditoría.',
      array[
        'catalogs.view',
        'structure.view',
        'personnel.view',
        'media.view',
        'responsives.view',
        'tickets.view',
        'audit.view'
      ]::text[]
    ),
    (
      'Solicitante',
      'Crea y da seguimiento a sus tiquets.',
      array[
        'personnel.view',
        'media.view',
        'tickets.view',
        'tickets.create'
      ]::text[]
    )
),
inserted as (
  insert into public.roles (name, description)
  select s.name, s.description
  from seed s
  where not exists (
    select 1 from public.roles r where lower(r.name) = lower(s.name)
  )
  returning id, name
)
insert into public.role_capabilities (role_id, capability_code)
select i.id, unnest(s.capabilities)
from inserted i
join seed s on lower(s.name) = lower(i.name)
on conflict do nothing;
