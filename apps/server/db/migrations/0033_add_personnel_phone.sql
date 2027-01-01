-- Optional contact phone or internal extension for personnel. Kept as free
-- text because an instance may store either a full phone number or a short
-- internal extension.

alter table public.personnel add column phone text;

alter table public.personnel
  add constraint personnel_phone_not_blank check (
    phone is null or length(btrim(phone)) > 0
  );
