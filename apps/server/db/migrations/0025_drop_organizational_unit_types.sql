-- Organizational unit types were only labels with no rule attached; units keep
-- their name and optional hierarchy.

alter table public.organizational_units drop column unit_type_id;

drop table public.organizational_unit_types;
