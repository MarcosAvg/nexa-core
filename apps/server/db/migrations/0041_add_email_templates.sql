-- Configurable subject/body templates for temporary pass and responsiva emails
-- prepared with mailto: on the client. Empty values are rejected by checks.

alter table public.instance_settings
  add column qr_email_subject text not null default 'Pase temporal de {nombre}',
  add column qr_email_body text not null default $$Hola {nombre},

Adjunto encontrarás tu pase temporal con código QR para {medio}. Motivo: {motivo}. También puedes abrirlo con este enlace:
{enlace}

Saludos.$$,
  add column responsiva_email_subject text not null default 'Responsiva de {nombre}',
  add column responsiva_email_body text not null default $$Hola {nombre},

Adjunto encontrarás tu responsiva firmada de {tipo} con folio {folio}.

Saludos.$$;

alter table public.instance_settings
  add constraint instance_settings_qr_subject_not_blank
    check (length(btrim(qr_email_subject)) > 0),
  add constraint instance_settings_qr_body_not_blank
    check (length(btrim(qr_email_body)) > 0),
  add constraint instance_settings_responsiva_subject_not_blank
    check (length(btrim(responsiva_email_subject)) > 0),
  add constraint instance_settings_responsiva_body_not_blank
    check (length(btrim(responsiva_email_body)) > 0);
