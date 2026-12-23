-- Structured resolution outcomes. Legacy free-text values are preserved as a
-- resolution note and normalized to the outcome for the ticket type.

update public.tickets
set
  resolution_data = resolution_data || jsonb_build_object(
    'note',
    coalesce(nullif(resolution_data->>'note', ''), resolution_outcome)
  ),
  resolution_outcome = case type
    when 'creation' then 'created'
    when 'modification' then 'updated'
    when 'block' then 'blocked'
    when 'termination' then 'terminated'
    when 'replacement' then 'replaced'
    else 'repaired'
  end
where status = 'resolved'
  and resolution_outcome is not null
  and resolution_outcome not in (
    'created', 'updated', 'blocked', 'terminated',
    'repaired', 'no_change', 'replaced'
  );

update public.tickets
set resolution_outcome = null
where status <> 'resolved'
  and resolution_outcome is not null
  and resolution_outcome not in (
    'created', 'updated', 'blocked', 'terminated',
    'repaired', 'no_change', 'replaced'
  );

alter table public.tickets
  add constraint tickets_resolution_outcome_value_check check (
    resolution_outcome is null
    or resolution_outcome in (
      'created', 'updated', 'blocked', 'terminated',
      'repaired', 'no_change', 'replaced'
    )
  ),
  add constraint tickets_resolution_outcome_type_check check (
    resolution_outcome is null
    or (type = 'creation' and resolution_outcome = 'created')
    or (type = 'modification' and resolution_outcome = 'updated')
    or (type = 'block' and resolution_outcome = 'blocked')
    or (type = 'termination' and resolution_outcome = 'terminated')
    or (type = 'replacement' and resolution_outcome = 'replaced')
    or (
      type = 'failure_report'
      and resolution_outcome in ('repaired', 'no_change', 'replaced')
    )
  );
