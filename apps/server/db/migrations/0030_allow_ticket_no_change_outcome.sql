-- Explicit no-change resolution is valid for every ticket type.

alter table public.tickets
  drop constraint tickets_resolution_outcome_type_check,
  add constraint tickets_resolution_outcome_type_check check (
    resolution_outcome is null
    or resolution_outcome = 'no_change'
    or (type = 'creation' and resolution_outcome = 'created')
    or (type = 'modification' and resolution_outcome = 'updated')
    or (type = 'block' and resolution_outcome = 'blocked')
    or (type = 'termination' and resolution_outcome = 'terminated')
    or (type = 'replacement' and resolution_outcome = 'replaced')
    or (type = 'assignment' and resolution_outcome = 'assigned')
    or (
      type = 'failure_report'
      and resolution_outcome in ('repaired', 'replaced')
    )
  );
