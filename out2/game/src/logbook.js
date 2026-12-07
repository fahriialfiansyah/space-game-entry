// The survey log: every find in order, with the day it was made, its place and its worth.

/** An empty log. */
export function createLog() {
  return { entries: [], total: 0 };
}

/** Write one entry; `icon` picks the glyph the HUD draws beside it. */
export function addEntry(log, { day, place, title, value, icon, tone }) {
  const entry = { day: Math.floor(day), place, title, value, icon, tone, age: 0 };
  log.entries.push(entry);
  log.total += value;
  return entry;
}

/** The newest `count` entries, newest first. */
export function latestEntries(log, count) {
  return log.entries.slice(-count).reverse();
}

/** Age every entry so the newest can glow as it lands in the panel. */
export function ageLog(log, dt) {
  for (const entry of log.entries) entry.age += dt;
}
