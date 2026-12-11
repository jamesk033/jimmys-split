-- Warmup sets per exercise in a workout (2 per exercise: 4 reps at 60% and 2 reps at 90% of the working weight).
-- Keyed by the exercise's position in the workout: { "0": [{ "weight_lb": 201, "reps": 4 }, { "weight_lb": null, "reps": 2 }] }.
-- weight_lb null = the recommended weight was used. Warmups never count toward sets, volume or PRs.
alter table public.lift_sessions add column if not exists warmups jsonb not null default '{}'::jsonb;
