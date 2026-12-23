-- Ticket motive for requesting a media assignment to an active person.

alter table public.tickets
  drop constraint tickets_type_check,
  add constraint tickets_type_check check (
    type in (
      'creation',
      'modification',
      'termination',
      'block',
      'failure_report',
      'replacement',
      'assignment'
    )
  );

alter table public.tickets
  drop constraint tickets_resolution_outcome_value_check,
  drop constraint tickets_resolution_outcome_type_check,
  add constraint tickets_resolution_outcome_value_check check (
    resolution_outcome is null
    or resolution_outcome in (
      'created', 'updated', 'blocked', 'terminated',
      'repaired', 'no_change', 'replaced', 'assigned'
    )
  ),
  add constraint tickets_resolution_outcome_type_check check (
    resolution_outcome is null
    or (type = 'creation' and resolution_outcome = 'created')
    or (type = 'modification' and resolution_outcome = 'updated')
    or (type = 'block' and resolution_outcome = 'blocked')
    or (type = 'termination' and resolution_outcome = 'terminated')
    or (type = 'replacement' and resolution_outcome = 'replaced')
    or (type = 'assignment' and resolution_outcome = 'assigned')
    or (
      type = 'failure_report'
      and resolution_outcome in ('repaired', 'no_change', 'replaced')
    )
  );
