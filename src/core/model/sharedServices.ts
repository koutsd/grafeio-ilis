// One list of services for every duty form (settings rev 9): the merge of the old per-form lists and the move of the
// seats of the 2nd room-guard table of ΣΒΕΝ to the weapon guards.
//
// Purpose: `shareSettings` turns the settings of rev 8 (one copy of the services per form: `blocks` = ΣΒΕΝ, `blocksSpen`,
//   `phases[].blocks`) into one list in `blocks`, where `BlockDef.offIn` says in which forms a service is switched off;
//   `moveSeats` gives the data that point at a post of the old 2nd table (`th5`…`th8`) the post of the weapon guards
//   (`op1`…`op4`); `SEAT_MOVE` is that map.
// Does NOT: read the services of a form (settingsAccess.ts `blocksOf`), run by itself (migrate.ts calls
//   `shareSettings`, main's store calls `moveSeats` once at the upgrade and after an undo of an older action) or write
//   the database.
// Owner layer: core/model (pure: no fs, no Electron, no React).
// Why: Michael 11/12: «Οι υπηρεσίες να είναι οι ίδιες σε όλες τις φρουρές αλλά να ενεργοποιούνται ξεχωριστά»; the same
//   post had another code in each form, and the duty check could not tell which post a shared code meant.
// @decision Michael 11/12: only «Ενεργή / Κλειστή» is per form; the codes of ΣΠΕΝ win; the 1st table of ΣΒΕΝ = the room
//   guards, the 2nd = the weapon guards, unarmed in every form (E1).
// Covering test: test/shared-services.test.ts.
import type { AppState } from './state';
import type { BlockDef, Phase, PostDef } from './duty';
import { DEFAULT_BLOCKS_SPEN } from './defaultBlocks';
import type { Settings } from './settings';
import { codeKey } from './codes';
import type { StoredCellMap } from './cellMapStore';
import { isShared } from './settingsAccess';

/** The posts of the 2nd room-guard table of ΣΒΕΝ and the weapon-guard posts they become. */
export const SEAT_MOVE: Readonly<Record<string, string>> = { th5: 'op1', th6: 'op2', th7: 'op3', th8: 'op4' };
const BLOCK_MOVE: Readonly<Record<string, string>> = { th2: 'op' };
const OLD_NAME = 'Θαλαμοφύλακες (β΄ πίνακας)';
const moveKey = (k: string) => SEAT_MOVE[k] ?? k;

// The 2nd table of ΣΒΕΝ (or a new version of it) as the weapon guards: id, kind, keys; default words become those of
// the weapon guards, the user's own words stay
function moved(b: BlockDef): BlockDef {
  const id = BLOCK_MOVE[b.id] ?? b.id;
  const of = b.of && BLOCK_MOVE[b.of];
  if (id === b.id && !of) return b;
  return {
    ...b,
    id,
    kind: 'op',
    ...(of ? { of } : {}),
    ...(b.name === OLD_NAME ? { name: 'Οπλοφύλακες' } : {}),
    posts: b.posts.map((p) => {
      const k = moveKey(p.k);
      const label = p.label.replace(/^Θαλαμοφύλακας (\d+)ος \(β΄\)$/, 'Οπλοφύλακας $1ος');
      return { ...p, k, label };
    }),
  };
}

/** Every form with its old list: ΣΠΕΝ first (its settings and codes win), then the form in force, ΣΒΕΝ, the others. */
function oldLists(st: Settings): [Phase, BlockDef[]][] {
  const spen = st.blocksSpen?.length ? st.blocksSpen : DEFAULT_BLOCKS_SPEN;
  const all: [Phase, BlockDef[]][] = [
    ['spen', spen],
    ['sven', st.blocks || []],
    ...(st.phases || []).map((x) => [x.id, x.blocks || []] as [Phase, BlockDef[]]),
  ];
  const cur = all.findIndex(([ph]) => ph === (st.phase || 'sven'));
  const order = cur > 1 ? [all[0], all[cur], ...all.slice(1).filter((_, i) => i + 1 !== cur)] : all;
  return order.map(([ph, list]) => [ph, list.map(moved)]);
}

// The posts of the winner, then the posts only another form had (their history keeps a post)
const joinPosts = (win: PostDef[], more: PostDef[][]): PostDef[] =>
  more.reduce((acc, list) => [...acc, ...list.filter((p) => !acc.some((q) => q.k === p.k))], win);

// The merged order: each list in turn; a service not placed yet goes right after the one before it in its own list
function mergedOrder(lists: BlockDef[][]): string[] {
  return lists.reduce<string[]>(
    (ids, list) =>
      list.reduce((out, b, i) => {
        if (out.includes(b.id)) return out;
        const at = i > 0 ? out.indexOf(list[i - 1].id) : -1;
        const pos = at < 0 ? (i === 0 ? 0 : out.length) : at + 1;
        return [...out.slice(0, pos), b.id, ...out.slice(pos)];
      }, ids),
    [],
  );
}

/** The old codes that are no longer written (Θ1α, Θ1β…): read as their post in an Excel made before the upgrade. */
function oldCodes(lists: BlockDef[][], blocks: BlockDef[], had: Record<string, string> | undefined) {
  const used = new Set(blocks.flatMap((b) => b.posts.map((p) => codeKey(p.code || ''))));
  const out: Record<string, string> = { ...(had || {}) };
  for (const b of lists.flat())
    for (const p of b.posts) {
      const key = codeKey(p.code || '');
      if (key && !used.has(key) && out[key] == null) out[key] = p.k;
    }
  return Object.keys(out).length ? out : undefined;
}

/**
 * The settings with one list of services (rev 9). A service that more forms had takes the settings of the first form
 * that has it (ΣΠΕΝ, the form in force, ΣΒΕΝ, the others) and the posts only the others had; it is switched off
 * (`offIn`) in a form that did not have it or had it inactive. A deleted service (`gone`) stays hidden everywhere.
 * The weapon guards are unarmed. The old codes go to `dutyCodeAliases`. The old lists stay empty, not missing.
 * @returns the same object when it already has one list (`rev` 9 or more)
 */
export function shareSettings(st: Settings): Settings {
  if (isShared(st)) return st;
  const lists = oldLists(st);
  const ids = mergedOrder(lists.map(([, l]) => l));
  const blocks = ids.map((id) => {
    const has = lists.flatMap(([ph, l]) => l.filter((b) => b.id === id).map((b) => [ph, b] as const));
    const win = has[0][1];
    const offIn = lists
      .filter(([ph]) => !has.some(([p, b]) => p === ph && ((!b.hidden && !b.offIn?.includes(ph)) || b.gone)))
      .map(([ph]) => ph);
    const b: BlockDef = {
      ...win,
      posts: joinPosts(
        win.posts,
        has.slice(1).map(([, x]) => x.posts),
      ),
      ...(id === 'op' ? { armed: false } : {}),
    };
    if (!b.gone) delete b.hidden;
    if (offIn.length && !b.gone) b.offIn = offIn;
    else delete b.offIn;
    return b;
  });
  const dutyCodeAliases = oldCodes(
    lists.map(([, l]) => l),
    blocks,
    st.dutyCodeAliases,
  );
  return {
    ...st,
    blocks,
    blocksSpen: [],
    ...(st.phases ? { phases: st.phases.map((x) => ({ ...x, blocks: [] })) } : {}),
    ...(dutyCodeAliases ? { dutyCodeAliases } : {}),
  };
}

const renameKeys = <T>(o: Record<string, T>): Record<string, T> | null =>
  Object.keys(o).some((k) => SEAT_MOVE[k] && o[SEAT_MOVE[k]] == null)
    ? Object.fromEntries(
        Object.entries(o).map(([k, v]) => [SEAT_MOVE[k] && o[SEAT_MOVE[k]] == null ? SEAT_MOVE[k] : k, v]),
      )
    : null;
const renameVals = (o: Record<string, string> | undefined) =>
  o && Object.values(o).some((v) => SEAT_MOVE[v])
    ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, moveKey(v)]))
    : null;
const moveMaps = (maps: StoredCellMap[] | undefined) =>
  maps?.some((m) => m.slots.some((x) => x.t === 'seat' && SEAT_MOVE[x.k]))
    ? maps.map((m) => ({ ...m, slots: m.slots.map((x) => (x.t === 'seat' ? { ...x, k: moveKey(x.k) } : x)) }))
    : null;

/**
 * The data that still point at a post of the old 2nd table (`th5`…`th8`) with the weapon-guard post instead: the seats
 * of every day, the permanent persons, the time corrections of armed duties, the codes of another unit's file, the
 * code aliases and the seat cells of the template maps. A day that already has the weapon-guard post keeps both.
 * Runs only when the settings have one list and no post `th5`…`th8` (a user's own post with such a key stays).
 * @returns the new state, or null when nothing points at those posts (the usual case: it is cheap to call often)
 */
export function moveSeats(s: AppState): AppState | null {
  const st = s.settings;
  if (!isShared(st) || (st.blocks || []).some((b) => b.posts.some((p) => SEAT_MOVE[p.k]))) return null;
  let changed = false;
  const guards = Object.fromEntries(
    Object.entries(s.guards).map(([d, g]) => {
      const n = renameKeys(g);
      if (n) changed = true;
      return [d, n || g];
    }),
  );
  const fixed = renameKeys(st.fixed || {});
  const unitOut = st.unitOut && renameKeys(st.unitOut);
  const unitCodes = renameVals(st.unitCodes);
  const dutyCodeAliases = renameVals(st.dutyCodeAliases);
  const cellMaps = moveMaps(st.cellMaps);
  const fix = s.dutyFix.some((f) => SEAT_MOVE[f.post]);
  if (!changed && !fixed && !unitOut && !unitCodes && !dutyCodeAliases && !cellMaps && !fix) return null;
  return {
    ...s,
    guards: changed ? guards : s.guards,
    dutyFix: fix ? s.dutyFix.map((f) => ({ ...f, post: moveKey(f.post) })) : s.dutyFix,
    settings: {
      ...st,
      ...(fixed ? { fixed } : {}),
      ...(unitOut ? { unitOut } : {}),
      ...(unitCodes ? { unitCodes } : {}),
      ...(dutyCodeAliases ? { dutyCodeAliases } : {}),
      ...(cellMaps ? { cellMaps } : {}),
    },
  };
}

/**
 * The upgrade step of rev 9 for a whole state: one list of services, then the seats of the old 2nd table moved.
 * Main's store runs it once after rev 8, and after an undo that put back settings or seats of an older version.
 * @returns the new state, or null when there is nothing to do
 */
export function upgradeShared(s: AppState): AppState | null {
  const up = isShared(s.settings) ? s : { ...s, settings: { ...shareSettings(s.settings), rev: 9 } };
  return moveSeats(up) || (up === s ? null : up);
}
