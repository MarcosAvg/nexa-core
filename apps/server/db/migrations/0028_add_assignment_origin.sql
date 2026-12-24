-- Distinguish a normal assignment from a replacement in assignment history and
-- pending-delivery views.

alter table public.media_assignments
  add column origin text not null default 'assignment';

alter table public.media_assignments
  add constraint media_assignments_origin_check
  check (origin in ('assignment', 'replacement'));

update public.media_assignments ma
set origin = 'replacement'
where exists (
  select 1
  from public.inventory_actions ia
  where ia.action_type = 'replacement'
    and ia.payload->>'newAssignmentId' = ma.id::text
);

create index media_assignments_pending_delivery_idx
  on public.media_assignments (assigned_at, id)
  where ended_at is null and delivered_at is null;
