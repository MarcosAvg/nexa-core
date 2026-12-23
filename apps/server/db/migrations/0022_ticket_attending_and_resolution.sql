-- Ticket ownership and structured resolution data.

alter table public.tickets
  add column attending_by uuid references public.users (id) on delete restrict,
  add column resolution_data jsonb not null default '{}'::jsonb;

create index tickets_attending_by_idx
  on public.tickets (attending_by)
  where attending_by is not null;
