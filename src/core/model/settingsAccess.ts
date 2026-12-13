// Readers and small writers of Settings: duty start, rooms and platoons, «ΗΚΑΙ» sections, duty forms (phases).
//
// Purpose: `dutyStartOf`, `roomCfg`/`platoonsOf`/`unitOf`, `hkOn`, and the phase (duty form) selectors `blocksOf`,
//   `phaseBase`, `phaseName`, `phaseList`, `lyOff`, `frouraFile`, `phaseBlocks`, `everyBlock`, `withBlocks`, and the
//   parts of a service per form `notIn` (made for other forms only) and `ownOf` (its own settings in a form).
// Does NOT: define Settings (settings.ts), migrate it (migrate.ts) or compute post codes (codes.ts).
// Owner layer: core/model (no fs, no Electron, no React).
// Why: every function here takes a Settings, so it must sit above settings.ts; the types they need sit below it.
// Covering tests: test/split-services.test.ts, test/own-phases.test.ts, test/units.test.ts, test/shifts.test.ts, test/hkai.test.ts.
import { DEFAULT_DUTY_START, okT } from './shifts';
import type { BasePhase, BlockDef, Phase } from './duty';
import { BLOCK_SHARED, PHASE_NAME } from './duty';
import type { HkSection } from './hkaiSettings';
import { HK_DEFAULT_OFF } from './hkaiSettings';
import type { Person } from './person';
import type { RoomSettings } from './rooms';
import { DEFAULT_ROOMS, makePlatoons, platoonShort } from './rooms';
import type { Platoon } from './rooms';
import type { Settings } from './settings';
import type { ISODate } from '../lib/dates';

/** When the duty cycle starts (HH:MM): Settings.dutyStart if valid, otherwise 14:00. */
export const dutyStartOf = (st?: Pick<Settings, 'dutyStart'> | null) =>
  okT(st?.dutyStart) ? st!.dutyStart! : DEFAULT_DUTY_START;
/** Room settings, or the default 8 rooms / 4 per platoon. */
export const roomCfg = (st?: Pick<Settings, 'rooms'> | null): RoomSettings => st?.rooms || DEFAULT_ROOMS;
/** The platoons: the user's own list, otherwise built from the two numbers. */
export const platoonsOf = (st?: Pick<Settings, 'rooms'> | null): Platoon[] => {
  const c = roomCfg(st);
  return c.platoons || makePlatoons(c.n, c.per);
};
/** Short platoon name of a person's room; a room that belongs to no platoon → «—». */
export const unitOf = (p: Pick<Person, 'room'>, st?: Pick<Settings, 'rooms'> | null) => {
  if (p.room == null) return '—';
  const u = platoonsOf(st).find((x) => x.rooms.includes(p.room!));
  return u ? platoonShort(u.name) : '—';
};
// The user's own duty form with this id (none for the built-in ΣΒΕΝ and ΣΠΕΝ)
const ownPhase = (st: Settings, ph: Phase) =>
  ph === 'sven' || ph === 'spen' ? undefined : (st.phases || []).find((x) => x.id === ph);
/**
 * True for settings with one list of services (rev 9 and later). Older settings (before the upgrade step of the store,
 * or the copy of an office that did not upgrade yet) are read as before: one list per form.
 */
export const isShared = (st: Pick<Settings, 'rev'>) => (st.rev || 0) >= 9;
// The services of each form, cached per list: the same array for the same form (the post caches key on it)
const formIdx = new WeakMap<BlockDef[], Map<Phase, BlockDef[]>>();
/** A service made only for other forms (`BlockDef.onlyIn`): it does not exist in `ph`. */
export const notIn = (b: Pick<BlockDef, 'onlyIn'>, ph: Phase): boolean => !!b.onlyIn && !b.onlyIn.includes(ph);
/**
 * The service as the form `ph` sees it: its own settings there (`BlockDef.ownIn`) with the shared fields of the one list;
 * the same object when it has none.
 */
export function ownOf(b: BlockDef, ph: Phase): BlockDef {
  const own = b.ownIn?.[ph];
  if (!own) return b;
  const shared = Object.fromEntries(BLOCK_SHARED.flatMap((k) => (b[k] !== undefined ? [[k, b[k]]] : [])));
  return { ...own, ...shared } as BlockDef;
}
// Does the form see the service other than the one list has it (off, not there, own settings)?
const changedIn = (b: BlockDef, ph: Phase) => !!b.offIn?.includes(ph) || notIn(b, ph) || !!b.ownIn?.[ph];
/**
 * The duty blocks of a form (default: the form in force). There is one list for all forms (settings rev 9,
 * `settings.blocks`); a service switched off in this form (`BlockDef.offIn`) or made for other forms only
 * (`BlockDef.onlyIn`) comes as inactive (`hidden`), so every reader treats it as before; a service with its own
 * settings in this form (`BlockDef.ownIn`) comes with them.
 * @decision Michael 11/12: the same services in every form, switched on or off per form.
 * @decision Dimitris 13/12: a service may have its own settings in a form, or be made for one form only.
 * @see test/shared-services.test.ts
 * @see test/split-services.test.ts
 */
export function blocksOf(settings: Settings, phase: Phase = settings.phase): BlockDef[] {
  if (!isShared(settings))
    return phase === 'spen' ? settings.blocksSpen : ownPhase(settings, phase)?.blocks || settings.blocks;
  const all = settings.blocks;
  // a form that is not there any more reads as ΣΒΕΝ, as before
  const ph = phase === 'spen' || ownPhase(settings, phase) ? phase : 'sven';
  if (!all.some((b) => changedIn(b, ph))) return all;
  let m = formIdx.get(all);
  if (!m) formIdx.set(all, (m = new Map()));
  let list = m.get(ph);
  if (!list) {
    list = all.map((b) => {
      if (!changedIn(b, ph)) return b;
      const v = ownOf(b, ph);
      return (b.offIn?.includes(ph) || notIn(b, ph)) && !v.hidden ? { ...v, hidden: true } : v;
    });
    m.set(ph, list);
  }
  return list;
}
/** Which built-in form it is written with (ΣΒΕΝ or ΣΠΕΝ): for the template, the cells, the signatures. */
export const phaseBase = (st: Settings, ph: Phase = st.phase): BasePhase =>
  ph === 'spen' ? 'spen' : ownPhase(st, ph)?.base || 'sven';
// @decision Michael 13/11: in unit mode the duty form is called «ΦΡΟΥΡΑ» (the ΣΠΕΝ one, no ΣΒΕΝ/ΣΠΕΝ); ΣΒΕΝ stays only
// if it is already the active form.
const UNIT_FROURA = 'ΦΡΟΥΡΑ';
/** Screen and file name of a duty form. */
export const phaseName = (st: Settings, ph: Phase = st.phase): string =>
  ph === 'sven' || ph === 'spen'
    ? st.mode === 'unit' && ph === 'spen'
      ? UNIT_FROURA
      : PHASE_NAME[ph]
    : ownPhase(st, ph)?.name || PHASE_NAME.sven;
/**
 * All duty forms in order: ΣΒΕΝ (not in unit mode unless active), ΣΠΕΝ, the user's own.
 * Deleted forms (PhaseDef.gone) and hidden ones (settings.phasesOff, «Κρύψε» ΣΒΕΝ/ΣΠΕΝ) are left out, except the one
 * in force; with `all` = true every form shows (to copy one as the base of a new form).
 * @decision Michael 1/12: delete own forms, hide ΣΒΕΝ/ΣΠΕΝ.
 * @see test/delete-service.test.ts
 */
export const phaseList = (st: Settings, all = false): { id: Phase; name: string; base: BasePhase; custom: boolean }[] => {
  const off = (id: Phase) => !all && id !== st.phase && !!st.phasesOff?.includes(id as BasePhase);
  return [
    ...((st.mode === 'unit' && st.phase !== 'sven') || off('sven')
      ? []
      : [{ id: 'sven' as Phase, name: PHASE_NAME.sven, base: 'sven' as BasePhase, custom: false }]),
    ...(off('spen') ? [] : [{ id: 'spen', name: phaseName(st, 'spen'), base: 'spen' as BasePhase, custom: false }]),
    ...(st.phases || []).filter((x) => !x.gone).map((x) => ({ id: x.id, name: x.name, base: x.base, custom: true })),
  ];
};
/**
 * Is the Λ/Υ or Δ/Υ (`k` = 'ly' | 'dy') inactive or deleted in the form? Then it is not in the «ΗΚΑΙ» (back page), not
 * in the ΦΡΟΥΡΑ and gets no permanent person.
 */
export const lyOff = (st: Settings, k: string, phase: Phase = st.phase || 'sven'): boolean =>
  (blocksOf(st, phase) || []).some((b) => b.kind === 'ly' && b.posts.some((p) => p.k === k && p.hidden));
/** Start of the Excel file name: «ΦΡΟΥΡΑ », «ΦΡΟΥΡΑ ΣΠΕΝ », «ΦΡΟΥΡΑ ΑΣΚΗΣΗ »; unit mode: plain «ΦΡΟΥΡΑ », never twice. */
export const frouraFile = (st: Settings, ph: Phase = st.phase || 'sven') =>
  'ΦΡΟΥΡΑ ' + (ph === 'sven' || (st.mode === 'unit' && ph === 'spen') ? '' : phaseName(st, ph) + ' ');
/**
 * The duties of every form (ΣΒΕΝ, ΣΠΕΝ, own), for whatever looks at all forms together (codes, history, columns):
 * the one list as each form sees it.
 */
export const phaseBlocks = (st: Settings): [Phase, BlockDef[]][] => [
  ['sven', blocksOf(st, 'sven')],
  ['spen', blocksOf(st, 'spen')],
  ...(st.phases || []).map((x) => [x.id, blocksOf(st, x.id)] as [Phase, BlockDef[]]),
];
// The one list and, after each service, its own settings in each form (`BlockDef.ownIn`): their posts are posts too
const ownIdx = new WeakMap<BlockDef[], BlockDef[]>();
function withOwn(all: BlockDef[]): BlockDef[] {
  if (!all.some((b) => b.ownIn)) return all;
  let list = ownIdx.get(all);
  if (!list) {
    list = all.flatMap((b) => [b, ...Object.keys(b.ownIn || {}).map((ph) => ownOf(b, ph))]);
    ownIdx.set(all, list);
  }
  return list;
}
/**
 * Every block of every form, flat (a service with its own settings in a form comes once more with them, same id): the one list (rev 9), or every old list one after the other (the old migrations
 * read it so).
 */
export const everyBlock = (st: Settings): BlockDef[] =>
  isShared(st)
    ? withOwn(st.blocks || [])
    : [...(st.blocks || []), ...(st.blocksSpen || []), ...(st.phases || []).flatMap((x) => x.blocks || [])];
/**
 * Is the duty in force on `day`? Without from/to: always.
 * @decision Michael 1/12: «Πότε ισχύει: Από–έως».
 * @see test/service-dates.test.ts
 */
export const blockOn = (b: Pick<BlockDef, 'from' | 'to'>, day: ISODate): boolean =>
  (!b.from || day >= b.from) && (!b.to || day <= b.to);
// Cache keyed by the settings object, like the post lists (core/duty/posts.ts).
const rootIdx = new WeakMap<Settings, Map<string, string>>();
const NO_ROOTS = new Map<string, string>();
/** New versions of duties (BlockDef.of): id of the copy → id of the first. Empty when there is none (the usual case). */
export function blockRoots(st: Settings): Map<string, string> {
  let m = rootIdx.get(st);
  if (m) return m;
  for (const b of everyBlock(st))
    if (b.of) {
      if (!m) m = new Map();
      m.set(b.id, b.of);
    }
  m = m || NO_ROOTS;
  rootIdx.set(st, m);
  return m;
}
/** The id of the first duty of a version (itself when it is not a copy): counts and columns go by it. */
export const rootOf = (st: Settings, id: string): string => blockRoots(st).get(id) ?? id;
// Every form a service can be switched off in
const formIds = (st: Settings): Phase[] => ['sven', 'spen', ...(st.phases || []).map((x) => x.id)];
// A service as the list of the form `ph` gave it back, in the one list: `hidden` of that form is its `offIn`
function backToShared(st: Settings, ph: Phase, b: BlockDef, was: BlockDef | undefined): BlockDef {
  const gone = !!b.gone;
  const off = new Set(was ? was.offIn || [] : formIds(st).filter((x) => x !== ph));
  if (gone) off.clear();
  else if (b.hidden && !was?.hidden) off.add(ph);
  else off.delete(ph);
  const out: BlockDef = { ...b };
  if (gone) out.hidden = true;
  else if (was?.hidden && b.hidden) out.hidden = true;
  else delete out.hidden;
  if (off.size) out.offIn = [...off];
  else delete out.offIn;
  return out;
}
/** A service of a form as its own settings there (`BlockDef.ownIn`): every field but the shared ones (`BLOCK_SHARED`). */
export const ownPart = (b: BlockDef) =>
  Object.fromEntries(
    Object.entries(b).filter(([k]) => !(BLOCK_SHARED as readonly string[]).includes(k)),
  ) as NonNullable<BlockDef['ownIn']>[string];
/**
 * The settings with the duties of one form changed: `list` is what `blocksOf(st, ph)` gave, changed. A switch to
 * inactive (`hidden`) switches the service off in `ph` only; a new service is on only in `ph`; a service left out of
 * `list` leaves every form; the order of `list` is the order of every form. A service with its own settings in `ph`
 * (`BlockDef.ownIn`) keeps the change there; a deleted one leaves every form.
 */
export function withBlocks(st: Settings, ph: Phase, list: BlockDef[]): Settings {
  if (!isShared(st)) {
    if (ph === 'spen') return { ...st, blocksSpen: list };
    if (ph === 'sven' || !ownPhase(st, ph)) return { ...st, blocks: list };
    return { ...st, phases: (st.phases || []).map((x) => (x.id === ph ? { ...x, blocks: list } : x)) };
  }
  const old = new Map((st.blocks || []).map((b) => [b.id, b]));
  return {
    ...st,
    blocks: list.map((b) => {
      const was = old.get(b.id);
      const out = backToShared(st, ph, b, was);
      if (!was?.ownIn?.[ph] || b.gone) return out;
      const res: BlockDef = { ...was, ownIn: { ...was.ownIn, [ph]: ownPart(b) } };
      if (out.offIn) res.offIn = out.offIn;
      else delete res.offIn;
      if (out.hidden) res.hidden = true;
      else delete res.hidden;
      return res;
    }),
  };
}
/** Is a «ΗΚΑΙ» section on? Sections off by default need hkai.on, the others are on unless in hkai.off. */
export const hkOn = (st: Settings, k: HkSection) =>
  HK_DEFAULT_OFF.includes(k) ? (st.hkai?.on || []).includes(k) : !(st.hkai?.off || []).includes(k);
