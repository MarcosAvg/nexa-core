-- Ticket evidence attachments are retired: tickets are requested from action forms
-- and follow-up uses comments. Existing files in FILES_DIR are not removed by SQL.

drop table public.ticket_attachments;
