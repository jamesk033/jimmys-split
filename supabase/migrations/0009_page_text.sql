-- A user's own wording for page headers, e.g. Key notes' title and line under it. {} = the defaults.
alter table public.lift_settings add column if not exists page_text jsonb not null default '{}'::jsonb;
