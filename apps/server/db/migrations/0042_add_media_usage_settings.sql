-- Instance settings for media usage counting: reference media type and low-usage threshold.

alter table public.instance_settings
  add column usage_media_type_id uuid references public.media_types (id) on delete set null,
  add column usage_threshold integer not null default 10,
  add constraint instance_settings_usage_threshold_check
    check (usage_threshold between 0 and 10000);
