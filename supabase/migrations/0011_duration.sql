-- Workout duration from the Stopwatch panel's "Workout duration" watch, saved when Finish workout is tapped.
alter table public.lift_sessions add column if not exists duration_sec integer check (duration_sec is null or duration_sec between 0 and 86400);
