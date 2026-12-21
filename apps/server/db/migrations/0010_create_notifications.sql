-- In-app notifications owned by a single account. No email delivery exists.

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  event_type text not null,
  resource_type text,
  resource_id uuid,
  ticket_id uuid references public.tickets (id) on delete cascade,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint notifications_event_type_not_blank
    check (length(btrim(event_type)) > 0),
  constraint notifications_resource_consistency
    check ((resource_type is null) = (resource_id is null)),
  constraint notifications_reference_present
    check (ticket_id is not null or resource_id is not null)
);

create index notifications_user_created_idx
  on public.notifications (user_id, created_at desc);
create index notifications_user_unread_idx
  on public.notifications (user_id)
  where read_at is null;

grant select, insert, update on public.notifications to nexa_app;
