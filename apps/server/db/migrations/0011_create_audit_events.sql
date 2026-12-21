-- Append-only audit log. nexa_app only has SELECT and INSERT; purge is an
-- explicit administrative action to be implemented in a later migration.

create table public.audit_events (
  id bigint generated always as identity primary key,
  actor_id uuid not null references public.users (id) on delete restrict,
  entity_type text not null,
  entity_id text not null,
  action text not null,
  data jsonb not null default '{}'::jsonb,
  ticket_id uuid references public.tickets (id) on delete restrict,
  inventory_action_id uuid references public.inventory_actions (id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint audit_events_entity_type_not_blank
    check (length(btrim(entity_type)) > 0),
  constraint audit_events_entity_id_not_blank
    check (length(btrim(entity_id)) > 0),
  constraint audit_events_action_not_blank check (length(btrim(action)) > 0)
);

create index audit_events_actor_id_idx on public.audit_events (actor_id);
create index audit_events_created_at_idx on public.audit_events (created_at);
create index audit_events_entity_idx
  on public.audit_events (entity_type, entity_id);
create index audit_events_ticket_id_idx
  on public.audit_events (ticket_id)
  where ticket_id is not null;

grant select, insert on public.audit_events to nexa_app;
grant usage, select on sequence public.audit_events_id_seq to nexa_app;
