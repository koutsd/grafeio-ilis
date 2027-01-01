// Handlers: the permanent people of a service («Μόνιμο άτομο»): set them, and keep their seats filled every day.
//
// Purpose: `handleSetFixed` (the dialog «Μόνιμο άτομο», one undo for the setting and the seats) and `handleFixedDays`
//   (every day by the app: the new day at the end of the period gets its permanent people).
// Does NOT: decide who can enter a seat (core/duty/fixedSeats.ts, with the check of the auto-fill).
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: @decision Dimitris 12/12: a permanent person is in his seat without «Συμπλήρωσε». A new person takes the seats of
//   the old one from tomorrow; what the user put by hand stays.
// Covering test: test/fixed-auto.test.ts.
import { addDays, dm, type ISODate } from '../../lib/dates';
import { shortName } from '../../model/person';
import type { AppState } from '../../model/state';
import { blocksOf } from '../../model/settingsAccess';
import { dropFixed, FIXED_DAYS, type FixedPut, putFixed } from '../../duty/fixedSeats';
import { personMap } from '../../duty/indexes';
import { postsOf } from '../../duty/posts';
import { daysTxt } from '../../duty/stayPut';
import type { CommandOf, Ctx, Result } from '../types';

/** How many «δεν μπήκε» reasons the text names before «και N ακόμα». */
const MAX_MISS = 4;

const filesOf = (days: readonly ISODate[]) =>
  days.length ? days.map((d) => 'Υπηρεσίες ' + dm(d)).concat('Έλεγχος υπηρεσιών') : [];
const seats = (n: number) => n + (n === 1 ? ' θέση' : ' θέσεις');

/** «μπήκαν σε 31 θέσεις ως 11/01 · 2 θέσεις έχουν ήδη άλλον · δεν μπήκε: ΝΙΚΑΣ Α. (Λ/Υ) 14, 15/12 (άδεια)»; [] = nothing to say. */
function putText(r: FixedPut, today: ISODate): string[] {
  const pm = personMap(r.state.people);
  const label = new Map(postsOf(r.state.settings).map((x) => [x.k, x.label]));
  const miss = r.miss.map((m) => `${shortName(pm.get(m.pid)!)} (${label.get(m.k)}) ${daysTxt(m.dates)}: ${m.why}`);
  return [
    ...(r.n ? ['μπήκαν σε ' + seats(r.n) + ' ως ' + dm(addDays(today, FIXED_DAYS))] : []),
    ...(r.busy ? [seats(r.busy) + (r.busy === 1 ? ' έχει' : ' έχουν') + ' ήδη άλλον και δεν άλλαξαν'] : []),
    ...(miss.length
      ? [
          'δεν μπήκαν: ' +
            miss.slice(0, MAX_MISS).join('; ') +
            (miss.length > MAX_MISS ? ' και ' + (miss.length - MAX_MISS) + ' ακόμα' : ''),
        ]
      : []),
  ];
}

/** Handler of the command `setFixed`: the permanent people of ONE service; the other services stay as they are. */
export function handleSetFixed(s: AppState, c: CommandOf<'setFixed'>, ctx: Ctx): Result {
  const block = blocksOf(s.settings).find((b) => b.id === c.block);
  if (!block) throw new Error('Δεν βρέθηκε η υπηρεσία');
  const pm = personMap(s.people);
  const posts = postsOf(s.settings).filter((x) => x.block === c.block);
  const keys = new Set(posts.map((x) => x.k));
  const was = s.settings.fixed || {};
  const mine = Object.fromEntries(posts.flatMap((x) => (c.fixed[x.k] ? [[x.k, c.fixed[x.k]!]] : [])));
  const others = Object.fromEntries(Object.entries(was).filter(([k]) => !keys.has(k)));
  const fixed = { ...others, ...mine };
  if (Object.values(mine).some((pid) => !pm.has(pid))) throw new Error('Δεν βρέθηκε το άτομο');
  const gone = Object.fromEntries([...keys].filter((k) => was[k] && was[k] !== fixed[k]).map((k) => [k, was[k]]));
  const drop = dropFixed(s.guards, ctx.today, gone);
  const fixedTo = Object.fromEntries(Object.entries(s.settings.fixedTo || {}).filter(([k]) => fixed[k]));
  // «Και ΣΚ / αργίες» (PR 2.19): only the seats of this service change, and only while they have a permanent person
  const offWk = Object.fromEntries(
    Object.entries(s.settings.fixedNoWk || {}).filter(([k]) => fixed[k] && (!c.noWk || !keys.has(k))),
  ) as Partial<Record<string, true>>;
  for (const k of keys) if (c.noWk?.[k] && fixed[k]) offWk[k] = true;
  const { fixedNoWk: _was, ...base } = s.settings;
  const settings = { ...base, fixed, fixedTo, ...(Object.keys(offWk).length ? { fixedNoWk: offWk } : {}) };
  const r = putFixed({ ...s, guards: drop.guards, settings }, ctx.today, keys);
  const who = posts.filter((x) => mine[x.k]).map((x) => x.label + ' ' + shortName(pm.get(mine[x.k])!));
  const changed = Object.keys({ ...s.guards, ...r.state.guards }).filter((d) => s.guards[d] !== r.state.guards[d]);
  return {
    state: r.state,
    text: [
      'Μόνιμα άτομα, ' + block.name + ': ' + (who.join(', ') || 'κανένα'),
      ...(drop.n ? ['ο προηγούμενος βγήκε από ' + seats(drop.n) + ' από αύριο'] : []),
      ...putText(r, ctx.today),
    ].join(' · '),
    files: filesOf(changed.sort()),
  };
}

/** Handler of the command `fixedDays` (every day, by the app): no undo; a history line only when it did more than the one new day. */
export function handleFixedDays(s: AppState, _c: CommandOf<'fixedDays'>, ctx: Ctx): Result {
  const r = putFixed(s, ctx.today);
  return {
    state: r.state,
    text: r.days.length > 1 ? 'Μόνιμα άτομα: ' + putText(r, ctx.today).join(' · ') : '',
    files: filesOf(r.days),
    source: 'auto',
    undoable: false,
  };
}
