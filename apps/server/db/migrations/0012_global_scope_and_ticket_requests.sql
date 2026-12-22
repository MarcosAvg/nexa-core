-- Global scope flag and structured ticket request data. A creation ticket has
-- no existing target person or media; it captures the requested person data.

alter table public.users
  add column has_global_scope boolean not null default false;

alter table public.tickets
  add column request_data jsonb not null default '{}'::jsonb;

alter table public.tickets drop constraint tickets_single_target_check;
alter table public.tickets add constraint tickets_target_check check (
  (
    type = 'creation'
    and target_person_id is null
    and target_media_id is null
  )
  or (
    type <> 'creation'
    and ((target_person_id is not null) <> (target_media_id is not null))
  )
);

-- Audit purge runs as the migration owner because nexa_app has no DELETE on
-- audit_events. The server checks audit.purge before calling it.
create function public.purge_audit_events(p_cutoff_at timestamptz, p_actor_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  deleted_count integer;
begin
  delete from public.audit_events where created_at < p_cutoff_at;
  get diagnostics deleted_count = row_count;
  insert into public.audit_events (actor_id, entity_type, entity_id, action, data)
  values (
    p_actor_id,
    'audit_event',
    'purge',
    'purged',
    jsonb_build_object('cutoffAt', p_cutoff_at, 'deletedCount', deleted_count)
  );
  return deleted_count;
end;
$$;

revoke all on function public.purge_audit_events(timestamptz, uuid) from public;
grant execute on function public.purge_audit_events(timestamptz, uuid) to nexa_app;
