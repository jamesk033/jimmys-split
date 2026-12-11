# Jimmy's Split: handoff notes

Lifting log (PWA) built by ICT_Jimmy (GitHub jamesk033). Sister site of Jimmy's Journal and built the same way. Read this first in any new chat.

## Where things live
- Repo: github.com/jamesk033/jimmys-split. Vercel project jimmys-split (pushes to main deploy automatically).
- Supabase: SAME project as Jimmy's Journal (ref qlpsjzjfmvrwgtpejvfs), so one account works on both. Tables are prefixed `lift_`. Username lives in the journal's `user_settings.username`.
- Migrations in `supabase/migrations/`. The owner pastes them into https://supabase.com/dashboard/project/qlpsjzjfmvrwgtpejvfs/sql/new . Always give new SQL inline in a code block.

## How the owner wants to work
- Direct and brief. Bullet or numbered lists. No em dashes.
- Include direct links when asking him to open something.
- Don't list problems unless asked; just say what to do.
- No redundancy: never show the same control twice on a page.
- Push everything live. Commit as jamesk033 / jameskester033@gmail.com.
- Never fabricate testimonials or stats.

## Stack
- Next.js 15 App Router, React 19, TypeScript, Tailwind 4, Recharts, zod. Supabase with RLS. Vitest + PGlite schema tests.
- Local check: `PREVIEW_MODE=1 npx next start -p 3456` then /preview/home, /preview/start, /preview/workout (preview uses lib/preview-owner.json), /preview/done, /preview/split, /preview/notes (Checklists), /preview/history, /preview/calendar, /preview/units, /preview/choice, /preview/split-empty, /preview/startover (add ?u=kg for kilos).
- Before pushing: `npx tsc --noEmit && npx vitest run && npx next build`.

## Rules baked into the code
- The split is a rotation of named days (`lift_days`, owner's: Upper, A Lower 1, Upper, A Lower 2, Upper, B Lower 1, Upper, B Lower 2; the four Upper days are identical, copied from the old A Upper 1, Dec 2026). Next day = the one after the last finished workout, wrapping around (lib/lift.ts `nextDay`). "Log rest day" saves a rest row that doesn't move the rotation. Any past day with nothing logged (from the first log, last 90 days) is saved as a rest day on the next page load (`backfillRestDays` in lib/data.ts); one rest row per date (0004).
- Days with the same name are one workout (owner asked, Dec 2026; lib/twins.ts `dayKey`/`twinsOf`): `setDayExercises` and `addToDay` copy the day's list onto every same-name day (`syncTwins`), the day card says "Linked", the Exercises tab picks same-name days together, and Edit as text keeps them identical (`unifyTwins`: the edited copy wins). Renaming a day to another day's name links it from its next exercise change.
- Exercise list (`lift_exercises`): muscle, name, equipment, sets (1 working set), rep range, weight, notes, alternative. Days point at exercises (`lift_day_exercises`), so weight carries across every day using it.
- Split page: every day is open at once, side by side in a horizontal swipe row (snap, ~360px each; owner asked, same as the journal's entry models); days drag left/right (`SortableList horizontal`). Days and exercises reorder by dragging a grip (@dnd-kit, mouse/touch/keyboard; no arrows). "Edit as text" tab shows the whole split in the import format (`splitToText`) and `replaceSplit` rebuilds days from it, matching exercises by name so notes, alternatives and history stay. Exercises are added through a day (type a new name or pick one from the list; `addToDay` creates and attaches in one server step) or from the Exercises tab (name + pick which days). Edited right in the day (tap a row). An exercise on no day is deleted by `pruneUnused` after day edits only (never on page load; the Split page just hides them via `exercisesInSplit`) and drops off Home's progress and best lifts. `setDayExercises` inserts the new list before deleting the old rows, so a failed save never empties a day. Adding an exercise that's already on a day is blocked with an amber warning (day card, Exercises tab day chips marked ✓ and skipped, `addToDay` refuses too); Edit as text warns when a day lists one twice (only one is kept). Past workouts keep their sets.
- No Add buttons (owner's rule: only deletes confirm). Every "add" box is `AddBox` (components/add-box.tsx): adds on Enter, on leaving the box, or at once when a suggestion is picked; text goes in Title Case. Exercises tab: type a name, tap a day chip to put it there.
- The old Key notes page is now "Checklists" (owner asked, Dec 2026; route still /notes, nav label Checklists): checklists first, note sections below only if any exist (Edit shows a Notes card to add them). Edit also makes the page title and the line under it editable (`lift_settings.page_text` 0009 {notes_title, notes_sub}, `savePageText`; missing = default, empty sub hides it).
- Checklist names are editable per user on the Checklists page (Edit, the card title; `lift_settings.checklist_labels` 0008, `saveChecklistLabel`, `kindLabel`/`kindTab` in lib/types.ts); used on Key notes, workout tabs and cards, and Conditions. Empty = default name.
- Checklist ticks match regardless of capitals (`hasTick`/`toggleTick`), so Title Case edits keep old ticks.
- Every delete uses `ConfirmDelete` (components/confirm-delete.tsx, same as Jimmy's Journal): tap once to arm, again to delete. No browser confirm popups.
- Rep ranges: 4-8 default, 4-6 hack squat and RDL, 6-10 forearms. Beat the top of the range (9, 7, 11) and the workout shows "Go up next time" (`shouldGoUp`).
- Weights stored in pounds (`*_lb` columns), shown in the user's unit (lib/units.ts). Units are picked right after sign-up (layout gate) and in Settings.
- One workout in progress at a time (unique index).
- Workout screen tabs: Pre-lift / Workout / Post-lift / Refuel. Autosaves everything. Each exercise has a "Next time" weight with +/- (5 lb or 2.5 kg) that writes to the exercise list.
- Warmups (owner asked, Dec 2026): every exercise shows W1 (4 reps at 60%) and W2 (2 reps at 90%) above its working set(s) (`WARMUPS`, `warmupWeight` in lib/lift.ts, exact, from the first working set's weight, live as it's typed). Stored in `lift_sessions.warmups` (0010) by exercise position; weight null = used the recommended. Warmups never count toward sets, volume, PRs or share pictures. Extra exercises get 1 working set.
- Alternative: "Use alt: X" button on each exercise card (today only; uses that exercise's weight if it's in your list), "Back to Y" undoes it. Not in the Edit panel (no duplicates).
- Est. max = Epley, sets of 1 to 12 reps only. PR = beats every earlier workout; first time doing a lift isn't a PR.
- Owner's own split, weights, checklists and notes are loaded by `0002_owner_split.sql`.
- After sign-up: username, then lbs/kg, then choose (layout gate, `lift_settings.setup`): "Use Jimmy's split" copies the admin's (first `app_admins` row) days, exercise list, checklists and key notes via `lift_template()`, never weights; "Build my own" starts empty. Settings has "Start over" to switch (type RESET; workouts stay).
- Paste-in import on the Split page (lib/import.ts): day name line, then "Muscle - Exercise - Equipment | weight | reps" lines, blank line between days. Reuses exercises with the same name.
- Every reorder is drag and drop (owner's rule, same as Jimmy's Journal): `Sortable` / `moveItem` in components/reorder.tsx (@dnd-kit, grip ⠿, mouse/touch/keyboard). No up/down arrows anywhere. Workout tabs: ⇅ opens a drag list for Pre-lift / Workout / Post-lift / Refuel (`lift_settings.tab_order`, `saveTabOrder`). Key notes sections and checklist items drag too. Sidebar pages drag per user (grip on hover; `lift_settings.nav_order` 0007, `saveNavOrder`, `arrange` in lib/arrange.ts); the phone More sheet uses the same order. The workout Edit panel autosaves (no Save button).
- Share pictures (lib/share-cards.ts, canvas, 1080 wide): finished workout (History detail), month (Calendar), weekly recap (Home "This week"). Share / Download / Post to Discord (components/share-actions.tsx). Discord channel = `site_settings` key `lift_discord_webhook`, set by the admin in Settings; non-admins need `SUPABASE_SERVICE_ROLE_KEY` in Vercel env for the server to read it (lib/site-settings.ts). Feedback goes to the journal's `discord_feedback` channel. Finish workout posts the workout picture to the channel automatically once (owner asked, Nov 2026): the finished page (`?done=1`) runs it via `discord.auto` in ShareActions, skipped when `lift_sessions.discord_posted_at` is set; the button then reads Post again.
- Workout photos (0006 `lift_images`, components/gallery.tsx ported from the journal): paste, pick or drop on any workout (live or finished). Files go in the journal's private bucket `journal-images` under `<user id>/lift-<workout id>/`. The first photo is drawn under the exercises on the workout share picture, in its own shape (never cropped, tall ones capped at 1600). Deleting a workout or all workouts removes the files.
- /faq: Help page (public) with a feedback form for signed-in users. Help is in the nav.
- Guest mode: "Look around without an account" (login and welcome) hits /guest, sets cookie `js_guest`; getContext returns example data (lib/preview-data.ts) and `GuestGate` blocks anything that changes data. Elements marked `data-guest-ok` stay usable (nav, tabs, expanders).
- First-run checklist on Home (components/first-run.tsx, hide saved in localStorage).
- No tick boxes on sets: a set with reps is done (`isDone`). The set number turns green once reps are in. Each exercise in a workout has Edit: change details (saves to exercise list), swap to the alternative for today, or remove from this workout.

- Conditions page (/conditions, lib/conditions.ts `liftConditions`): what shows up on PR days vs flat days. A workout counts if at least one of its lifts was done before; PR = beats every earlier estimated max (same as `prsIn`). Pre-lift ticks count for that workout; post-lift and refuel ticks count for the workout after. Also rest before, day of the split, day of the week. Edges/leaks: rows with 3+ workouts at least 10 points above/below the average PR rate.
- Public share links (0007): a finished workout's Share card has "Public link" (`setWorkoutShare`, `lift_sessions.share_token`); /l/[token] is a public read-only page (`shared_workout` RPC, security definer: day, date, sets, notes, first photo, username, units, earlier bests per lift so it can mark PRs). `/l` is in middleware PUBLIC_PATHS.
- Title Case (owner asked, same as the journal): `titleCase` in lib/title-case.ts at display (day names, exercise names, checklist items and names, note titles, share pictures, public page) and in edit boxes, like the journal: boxes open in Title Case and re-case on blur, and new items are added in Title Case. Ticks and PR matching ignore case.

## Ideas not built yet (only if asked)
- Push reminders, rest timer, plate calculator, bodyweight chart.
