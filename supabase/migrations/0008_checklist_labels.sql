-- Names for the three checklists (Pre-lift checklist, Post-lift checklist, Refueling), editable on Key notes.
-- {} = the default names.
alter table public.lift_settings add column if not exists checklist_labels jsonb not null default '{}'::jsonb;
