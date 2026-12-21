-- Physical structure: buildings, floors, areas and special accesses. The
-- visible vocabulary lives in location_node_types; semantic_kind is fixed in
-- code so domain rules can depend on it.

create table public.location_node_types (
  id uuid primary key default gen_random_uuid(),
  semantic_kind text not null,
  name text not null,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint location_node_types_semantic_kind_check
    check (semantic_kind in ('building', 'floor', 'special_access', 'other_area')),
  constraint location_node_types_name_not_blank check (length(btrim(name)) > 0)
);

create unique index location_node_types_name_lower_key
  on public.location_node_types (lower(name));

create table public.location_nodes (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.location_nodes (id) on delete restrict,
  node_type_id uuid not null references public.location_node_types (id) on delete restrict,
  name text not null,
  has_access_control boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint location_nodes_name_not_blank check (length(btrim(name)) > 0),
  constraint location_nodes_parent_not_self check (parent_id is null or parent_id <> id)
);

create index location_nodes_parent_id_idx on public.location_nodes (parent_id);
create index location_nodes_node_type_id_idx on public.location_nodes (node_type_id);

create function public.validate_location_node() returns trigger
language plpgsql as $$
declare
  node_kind text;
begin
  select semantic_kind into node_kind
  from public.location_node_types
  where id = new.node_type_id;

  if node_kind = 'building' and new.parent_id is not null then
    raise exception 'Building nodes cannot have a parent';
  end if;

  if node_kind is not null and node_kind <> 'building' and new.parent_id is null then
    raise exception 'Only building nodes can be root nodes';
  end if;

  if new.parent_id is not null and exists (
    with recursive ancestors as (
      select id, parent_id
      from public.location_nodes
      where id = new.parent_id
      union
      select n.id, n.parent_id
      from public.location_nodes n
      join ancestors a on n.id = a.parent_id
    )
    select 1 from ancestors where id = new.id
  ) then
    raise exception 'Location hierarchy cannot contain cycles';
  end if;

  return new;
end;
$$;

create trigger location_node_types_set_updated_at
before update on public.location_node_types
for each row execute function public.set_updated_at();

create trigger location_nodes_set_updated_at
before update on public.location_nodes
for each row execute function public.set_updated_at();

create trigger location_nodes_validate
before insert or update of parent_id, node_type_id on public.location_nodes
for each row execute function public.validate_location_node();

grant select, insert, update, delete on public.location_node_types to nexa_app;
grant select, insert, update, delete on public.location_nodes to nexa_app;
grant execute on function public.validate_location_node() to nexa_app;
