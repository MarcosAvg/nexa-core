alter table public.media_types add column color text;

with ranked as (
  select id,
    (row_number() over (order by created_at, id) - 1) % 6 as color_index
  from public.media_types
)
update public.media_types mt
set color = (
  array['slate', 'blue', 'emerald', 'amber', 'rose', 'violet']
)[ranked.color_index + 1]
from ranked
where ranked.id = mt.id;

alter table public.media_types
  alter column color set default 'slate';

alter table public.media_types
  alter column color set not null;

alter table public.media_types
  add constraint media_types_color_check check (
    color in ('slate', 'blue', 'emerald', 'amber', 'rose', 'violet')
  );
