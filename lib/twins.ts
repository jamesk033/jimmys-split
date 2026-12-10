/**
 * Days with the same name are one workout (owner asked, Dec 2026: his four "Upper" days):
 * changing the exercises on one changes every day with that name.
 */
export const dayKey = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

/** Other days with the same name as `id`. */
export function twinsOf<T extends { id: string; name: string }>(days: T[], id: string): T[] {
  const me = days.find((d) => d.id === id);
  if (!me) return [];
  const k = dayKey(me.name);
  return days.filter((d) => d.id !== id && dayKey(d.name) === k);
}

/**
 * Edit as text: when days share a name but list different exercises, the one that was changed wins
 * (it differs from the list saved before), or the first one if none was. Every same-name day gets that list.
 */
export function unifyTwins<D extends { name: string; exercises: { name: string }[] }>(days: D[], before: Map<string, string[]>): D[] {
  const sig = (d: D) => d.exercises.map((x) => x.name.trim().toLowerCase()).join("|");
  const winner = new Map<string, D>();
  for (const d of days) {
    const k = dayKey(d.name);
    const old = before.get(k)?.join("|");
    const cur = winner.get(k);
    if (!cur) winner.set(k, d);
    else if (old !== undefined && sig(cur) === old && sig(d) !== old) winner.set(k, d);
  }
  return days.map((d) => ({ ...d, exercises: winner.get(dayKey(d.name))!.exercises }));
}
