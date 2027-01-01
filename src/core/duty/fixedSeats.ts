// The permanent people enter their empty seats by themselves, with no auto-fill: today and the next `FIXED_DAYS` days.
//
// Purpose: `putFixed` (the plan and the new state) and `dropFixed` (the later seats of a man who is no longer permanent).
// Does NOT: judge the rules again (`fixedAway` in autofill.ts is the one check, also of the auto-fill), replace anybody
//   who is in a seat, touch a past day, or write the texts (commands/handlers/fixed.ts).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: @decision Dimitris 12/12: a seat with a permanent person must not say «κενή» until «Συμπλήρωσε» is pressed. The
//   seats are written in `guards` (not calculated on read), so every screen, count and paper sees them as any other seat.
//   `settings.fixedTo` remembers how far each seat was done, so a seat that the user empties is not filled again.
// Covering test: test/fixed-auto.test.ts.
import { addDays, type ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { fixedAway } from './autofill';
import { fixedOnDay } from './fixedWeekend';
import { dutyIndexOf } from './dutyIndex';
import { personMap } from './indexes';
import { postsOf, postsOn } from './posts';

/** How many days after today the permanent people are in their seats. */
export const FIXED_DAYS = 30;

/** Days a permanent person did not enter his empty seat, with one reason. */
export interface FixedMiss {
  pid: number;
  k: string;
  why: string;
  dates: ISODate[];
}

/** The result of {@link putFixed}: the same `state` object when nothing changed. */
export interface FixedPut {
  state: AppState;
  /** Seats filled. */
  n: number;
  /** Days that got a person. */
  days: ISODate[];
  miss: FixedMiss[];
  /** Seats of these days that another person holds (they stay as they are). */
  busy: number;
}

/**
 * Puts every permanent person in his empty seats, from today to today + {@link FIXED_DAYS}.
 * @param again seats done from today again, also where `fixedTo` says they were done (the user just saved them)
 */
export function putFixed(s: AppState, today: ISODate, again?: ReadonlySet<string>): FixedPut {
  const fixed = s.settings.fixed || {};
  const done = s.settings.fixedTo || {};
  const last = addDays(today, FIXED_DAYS);
  const pm = personMap(s.people);
  // a man out of the strength is not done, so his seats fill when he comes back
  const from = new Map<string, ISODate>();
  for (const { k } of postsOf(s.settings)) {
    const d = done[k];
    const start = d && d >= today && !again?.has(k) ? addDays(d, 1) : today;
    if (fixed[k] && pm.get(fixed[k]!)?.active && start <= last) from.set(k, start);
  }
  const out: FixedPut = { state: s, n: 0, days: [], miss: [], busy: 0 };
  if (!from.size) return out;
  let st = s;
  for (let d = today; d <= last; d = addDays(d, 1)) {
    const idx = dutyIndexOf(st);
    const was = st.guards[d] || {};
    let g = was;
    for (const x of postsOn(s.settings, d)) {
      const start = from.get(x.k);
      if (!start || d < start || !fixedOnDay(s, d, x.k)) continue; // «Και ΣΚ / αργίες» off
      const pid = fixed[x.k]!;
      if (g[x.k]) {
        if (g[x.k] !== pid) out.busy++;
        continue;
      }
      const why = fixedAway(st, d, pid, x, idx);
      if (why) {
        const m = out.miss.find((y) => y.pid === pid && y.k === x.k && y.why === why);
        if (m) m.dates.push(d);
        else out.miss.push({ pid, k: x.k, why, dates: [d] });
        continue;
      }
      g = { ...g, [x.k]: pid };
      st = { ...st, guards: { ...st.guards, [d]: g } };
      out.n++;
    }
    if (g !== was) out.days.push(d);
  }
  const fixedTo = { ...done, ...Object.fromEntries([...from.keys()].map((k) => [k, last])) };
  out.state = { ...st, settings: { ...st.settings, fixedTo } };
  return out;
}

/**
 * Takes the people of `old` (seat key → person) out of these seats on every day AFTER today; today stays, its paper may
 * be out already.
 * @returns the new guards and how many seats got empty
 */
export function dropFixed(
  guards: AppState['guards'],
  today: ISODate,
  old: Partial<Record<string, number>>,
): { guards: AppState['guards']; n: number } {
  let n = 0;
  const next: AppState['guards'] = {};
  for (const d of Object.keys(guards)) {
    const g = guards[d];
    const out = d > today ? Object.keys(old).filter((k) => old[k] && g[k] === old[k]) : [];
    n += out.length;
    const rest = out.length ? Object.fromEntries(Object.entries(g).filter(([k]) => !out.includes(k))) : g;
    if (Object.keys(rest).length || !out.length) next[d] = rest;
  }
  return n ? { guards: next, n } : { guards, n };
}
