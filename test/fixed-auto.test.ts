// The permanent people are in their seats without «Συμπλήρωσε αυτόματα» (@decision Dimitris 12/12): `setFixed`, `fixedDays`.
// Purpose: the seats from today to 30 days, what stays as the user left it, the change of person, one undo. Fake names only.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { FIXED_DAYS } from '../src/core/duty/fixedSeats';
import { apply, type Command } from '../src/shared/commands';
import { addDays } from '../src/shared/dates';
import type { AppState } from '../src/shared/domain';
import { postsOf } from '../src/shared/rules';
import { Store } from '../src/main/shared/db';
import { fakeState } from './fixtures';

const D = '2026-12-14';
const LAST = addDays(D, FIXED_DAYS);
const days = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => addDays(D, from + i));
let n = 0;
const act = (s: AppState, c: Command, today = D) => apply(s, c, { today, newId: () => 'x' + ++n });
const run = (s: AppState, c: Command, today = D) => act(s, c, today).state;
const ly = (s: AppState, fixed: Record<string, number>) => run(s, { t: 'setFixed', block: 'ly', fixed });
/** An empty calendar: only the permanent people write in it. */
const base = (): AppState => ({ ...fakeState(40), guards: {}, dutyLog: {}, statuses: [] });

describe('setFixed', () => {
  it('fills the empty seats from today to 30 days, and nothing else', () => {
    const r = act(base(), { t: 'setFixed', block: 'ly', fixed: { ly: 7, dy: 8 } });
    for (const d of days(0, FIXED_DAYS)) expect(r.state.guards[d]).toEqual({ ly: 7, dy: 8 });
    expect(Object.keys(r.state.guards)).toHaveLength(FIXED_DAYS + 1);
    expect(r.state.settings.fixedTo).toEqual({ ly: LAST, dy: LAST });
    expect(r.text).toContain('μπήκαν σε 62 θέσεις ως 13/01');
  });
  it('a seat of another service: the permanent people of Λ/Υ stay', () => {
    const k = postsOf(base().settings).find((x) => x.block !== 'ly')!;
    const s = run(ly(base(), { ly: 7 }), { t: 'setFixed', block: k.block, fixed: { [k.k]: 9 } });
    expect(s.settings.fixed).toEqual({ ly: 7, [k.k]: 9 });
    expect(s.guards[LAST]).toEqual({ ly: 7, [k.k]: 9 });
  });
  it('never takes out a person who is in the seat, and says it', () => {
    const r = act({ ...base(), guards: { [D]: { ly: 5 } } }, { t: 'setFixed', block: 'ly', fixed: { ly: 7 } });
    expect(r.state.guards[D].ly).toBe(5);
    expect(r.state.guards[addDays(D, 1)].ly).toBe(7);
    expect(r.text).toContain('1 θέση έχει ήδη άλλον');
  });
  it('on leave, or in another seat that day: the seat stays empty and the text says the days', () => {
    const other = postsOf(base().settings).find((x) => x.block !== 'ly')!.k;
    let s: AppState = { ...base(), guards: { [addDays(D, 6)]: { [other]: 7 } } };
    s = {
      ...s,
      statuses: [{ id: 'l', pid: 7, type: 'NOS', from: addDays(D, 2), to: addDays(D, 3) }] as AppState['statuses'],
    };
    const r = act(s, { t: 'setFixed', block: 'ly', fixed: { ly: 7 } });
    expect(r.state.guards[addDays(D, 2)]?.ly).toBeUndefined();
    expect(r.state.guards[addDays(D, 6)]).toEqual({ [other]: 7 });
    expect(r.state.guards[addDays(D, 10)].ly).toBe(7);
    expect(r.text).toContain('δεν μπήκαν');
  });
  it('a new person takes the seats of the old one from tomorrow; «Κανένας» empties them; today and the past stay', () => {
    const y = addDays(D, -1);
    const s = ly({ ...base(), guards: { [y]: { ly: 7 } } }, { ly: 7, dy: 8 });
    const t = ly(s, { ly: 8, dy: 7 }); // the two exchange
    expect(t.guards[y].ly).toBe(7);
    expect(t.guards[D]).toEqual({ ly: 7, dy: 8 });
    for (const d of days(1, FIXED_DAYS)) expect(t.guards[d]).toEqual({ ly: 8, dy: 7 });
    const none = ly(t, {});
    expect(Object.keys(none.guards).sort()).toEqual([y, D]);
    expect(none.settings.fixed).toEqual({});
    expect(none.settings.fixedTo).toEqual({});
  });
});

describe('fixedDays (every day by the app)', () => {
  it('a permanent person of an older version enters at the first run; the second run changes nothing', () => {
    const b = base();
    const s: AppState = { ...b, settings: { ...b.settings, fixed: { ly: 7 } } };
    const r = act(s, { t: 'fixedDays' });
    expect(r.state.guards[D].ly).toBe(7);
    expect(r.state.guards[LAST].ly).toBe(7);
    expect(r.undoable).toBe(false);
    expect(run(r.state, { t: 'fixedDays' })).toBe(r.state);
  });
  it('next day: only the new day; a seat the user emptied stays empty', () => {
    let s = ly(base(), { ly: 7 });
    const cleared = addDays(D, 5);
    s = run(s, { t: 'clearDay', date: cleared });
    const r = act(s, { t: 'fixedDays' }, addDays(D, 1));
    expect(r.state.guards[addDays(LAST, 1)]).toEqual({ ly: 7 });
    expect(r.state.guards[cleared]).toBeUndefined();
    expect(r.text).toBe('');
  });
  it('out of the strength: no seat; back in the strength: his seats fill', () => {
    const b = ly(base(), { ly: 7 });
    const out: AppState = {
      ...b,
      guards: {},
      settings: { ...b.settings, fixedTo: {} },
      people: b.people.map((p) => (p.id === 7 ? { ...p, active: false } : p)),
    };
    expect(run(out, { t: 'fixedDays' })).toBe(out);
    expect(run({ ...out, people: b.people }, { t: 'fixedDays' }).guards[D].ly).toBe(7);
  });
});

it('one undo takes back the setting and the seats', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ilh-fixed-'));
  const st = new Store(dir, require.resolve('sql.js/dist/sql-wasm.wasm'));
  await st.open();
  st.commit(base());
  const before = JSON.stringify([st.state.guards, st.state.settings]);
  const patch = st.commit(ly(st.state, { ly: 7 }));
  expect(st.state.guards[LAST].ly).toBe(7);
  st.revert(patch);
  expect(JSON.stringify([st.state.guards, st.state.settings])).toBe(before);
  fs.rmSync(dir, { recursive: true, force: true });
});
