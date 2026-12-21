-- Individual tickets, their comments and attachments, and reusable inventory
-- actions. Ticket links/derivations are intentionally absent.

create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  type text not null,
  status text not null default 'open',
  requester_id uuid not null references public.users (id) on delete restrict,
  target_person_id uuid references public.personnel (id) on delete restrict,
  target_media_id uuid references public.access_media (id) on delete restrict,
  description text,
  resolution_outcome text,
  pause_reason text,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tickets_type_check check (
    type in (
      'creation',
      'modification',
      'termination',
      'block',
      'failure_report',
      'replacement'
    )
  ),
  constraint tickets_status_check check (
    status in (
      'open',
      'in_progress',
      'paused',
      'resolved',
      'rejected',
      'cancelled'
    )
  ),
  constraint tickets_single_target_check
    check ((target_person_id is not null) <> (target_media_id is not null)),
  constraint tickets_paused_reason_check check (
    status <> 'paused' or length(btrim(coalesce(pause_reason, ''))) > 0
  ),
  constraint tickets_rejected_reason_check check (
    status <> 'rejected' or length(btrim(coalesce(rejection_reason, ''))) > 0
  ),
  constraint tickets_resolved_outcome_check check (
    status <> 'resolved' or length(btrim(coalesce(resolution_outcome, ''))) > 0
  )
);

create index tickets_requester_id_idx on public.tickets (requester_id);
create index tickets_status_idx on public.tickets (status);
create index tickets_target_person_id_idx
  on public.tickets (target_person_id)
  where target_person_id is not null;
create index tickets_target_media_id_idx
  on public.tickets (target_media_id)
  where target_media_id is not null;

create table public.ticket_comments (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets (id) on delete cascade,
  author_id uuid not null references public.users (id) on delete restrict,
  body text not null,
  created_at timestamptz not null default now(),
  constraint ticket_comments_body_not_blank check (length(btrim(body)) > 0)
);

create index ticket_comments_ticket_id_idx
  on public.ticket_comments (ticket_id, created_at);

create table public.ticket_attachments (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets (id) on delete cascade,
  file_path text not null,
  mime_type text not null,
  byte_size bigint not null,
  uploaded_by uuid not null references public.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint ticket_attachments_file_path_not_blank
    check (length(btrim(file_path)) > 0 and file_path not like '/%'),
  constraint ticket_attachments_mime_type_not_blank
    check (length(btrim(mime_type)) > 0),
  constraint ticket_attachments_byte_size_positive check (byte_size > 0)
);

create index ticket_attachments_ticket_id_idx
  on public.ticket_attachments (ticket_id);

create table public.inventory_actions (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid references public.tickets (id) on delete restrict,
  action_type text not null,
  actor_id uuid not null references public.users (id) on delete restrict,
  target_person_id uuid references public.personnel (id) on delete restrict,
  target_media_id uuid references public.access_media (id) on delete restrict,
  payload jsonb not null default '{}'::jsonb,
  executed_at timestamptz not null default now(),
  constraint inventory_actions_action_type_not_blank
    check (length(btrim(action_type)) > 0),
  constraint inventory_actions_single_target_check
    check ((target_person_id is not null) <> (target_media_id is not null))
);

create index inventory_actions_ticket_id_idx on public.inventory_actions (ticket_id);
create index inventory_actions_target_person_id_idx
  on public.inventory_actions (target_person_id)
  where target_person_id is not null;
create index inventory_actions_target_media_id_idx
  on public.inventory_actions (target_media_id)
  where target_media_id is not null;

create trigger tickets_set_updated_at
before update on public.tickets
for each row execute function public.set_updated_at();

grant select, insert, update on public.tickets to nexa_app;
grant select, insert on public.ticket_comments to nexa_app;
grant select, insert on public.ticket_attachments to nexa_app;
grant select, insert on public.inventory_actions to nexa_app;
