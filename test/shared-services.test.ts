// One list of services for every duty form (settings rev 9, Michael 11/12): the same services in ΣΒΕΝ, ΣΠΕΝ and the
// user's own forms, switched on or off per form; the 2nd table of ΣΒΕΝ is the Οπλοφύλακες (unarmed), with the codes
// of ΣΠΕΝ. Covers the upgrade of old settings and seats, an undo of an older action, the old codes in a duty check and
// the old ΣΒΕΝ template with two «ΘΑΛΑΜΟΦΥΛΑΚΕΣ» tables. Fake names only.
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import JSZip from 'jszip';
import { apply } from '../src/shared/commands';
import { blocksOf, DEFAULT_SETTINGS, type AppState, type BlockDef, type Settings } from '../src/shared/domain';
import { DEFAULT_BLOCKS, DEFAULT_BLOCKS_SPEN } from '../src/core/model/defaultBlocks';
import { moveSeats, shareSettings, upgradeShared } from '../src/core/model/sharedServices';
import { codeErrors, readDuty } from '../src/shared/codes';
import { fillFroura } from '../src/main/exports';
import { Workbook } from '../src/main/xlsx';
import { Store } from '../src/main/db';
import { emptyPatch } from '../src/main/shared/db/patch';
import { fakeState } from './fixtures';

const D = '2026-10-12';
const ctx = { today: D, newId: () => Math.random().toString(36).slice(2) };
const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const T = (n: string) => fs.readFileSync(path.join(__dirname, '..', 'templates', n));
const gate: BlockDef = {
  id: 'c1',
  kind: 'other',
  name: 'Πύλη',
  armed: false,
  custom: true,
  posts: [{ k: 'c1a', label: 'Πύλη 1', short: '1', code: 'Υ1' }],
};
// settings as a version before rev 9 kept them: one list per form
const oldSettings = (o: Partial<Settings> = {}): Settings => ({
  ...DEFAULT_SETTINGS,
  rev: 8,
  blocks: [...DEFAULT_BLOCKS, gate],
  blocksSpen: DEFAULT_BLOCKS_SPEN,
  ...o,
});
const on = (st: Settings, ph: string) =>
  blocksOf(st, ph)
    .filter((b) => !b.hidden)
    .map((b) => b.id);

describe('one list of services (rev 9)', () => {
  it('the defaults: the same list in both forms; ΣΚΟΠΟΙ and ΤΑΕ off in ΣΒΕΝ; Οπλοφύλακες unarmed, codes of ΣΠΕΝ, no false error', () => {
    const st = DEFAULT_SETTINGS;
    expect(st.rev).toBe(10);
    expect(st.blocksSpen).toEqual([]);
    expect(on(st, 'sven')).toEqual(['ly', 'th', 'op', 'mg']);
    expect(on(st, 'spen')).toEqual(['ly', 'th', 'op', 'sk', 'mg', 'tae']);
    expect(st.blocks.find((b) => b.id === 'op')!.armed).toBe(false);
    expect(st.blocks.find((b) => b.id === 'th')!.posts.map((p) => p.code)).toEqual(['Θ1', 'Θ2', 'Θ3', 'Θ4']);
    expect(codeErrors(st)).toEqual([]);
  });
  it('old settings: one list, each service off where it was not, the old 2nd table of ΣΒΕΝ gone, a service only ΣΒΕΝ had stays off in ΣΠΕΝ', () => {
    const st = shareSettings(oldSettings());
    expect(st.blocksSpen).toEqual([]);
    expect(st.blocks.some((b) => b.id === 'th2')).toBe(false);
    expect(st.blocks.flatMap((b) => b.posts.map((p) => p.k))).not.toContain('th5');
    expect({ ...st, rev: 9 }.blocks.find((b) => b.id === 'c1')!.offIn).toEqual(['spen']);
    const s9 = { ...st, rev: 9 };
    expect(on(s9, 'sven')).toEqual(['ly', 'th', 'op', 'mg', 'c1']);
    expect(on(s9, 'spen')).toEqual(['ly', 'th', 'op', 'sk', 'mg', 'tae']);
    expect(s9.blocks.find((b) => b.id === 'op')!.armed).toBe(false);
    expect(codeErrors(s9)).toEqual([]);
    expect(shareSettings(s9)).toBe(s9);
  });
  it('an own form: no list of its own; a service switched off in it stays on in the others', () => {
    let s = fakeState(10);
    s = apply(s, { t: 'addPhase', name: 'Άσκηση', from: 'spen' }, ctx).state;
    const id = s.settings.phases![0].id;
    expect(s.settings.phases![0].blocks).toEqual([]);
    expect(on(s.settings, id)).toEqual(on(s.settings, 'spen'));
    s = apply(s, { t: 'setBlock', phase: id, id: 'sk', patch: { hidden: true } }, ctx).state;
    expect(on(s.settings, id)).not.toContain('sk');
    expect(on(s.settings, 'spen')).toContain('sk');
  });
  it('the seats of the old 2nd table move to the Οπλοφύλακες: days, permanent persons, code aliases; a day that has both keeps both', () => {
    const s0 = fakeState(10);
    const old: AppState = {
      ...s0,
      settings: oldSettings({ fixed: { th6: 3 }, dutyCodeAliases: { ΧΧ: 'th7' } }),
      guards: { [D]: { th1: 1, th5: 2 }, '2026-10-13': { th8: 4, op4: 5 } },
    };
    const up = upgradeShared(old)!;
    expect(up.settings.rev).toBe(9);
    expect(up.guards[D]).toEqual({ th1: 1, op1: 2 });
    expect(up.guards['2026-10-13']).toEqual({ th8: 4, op4: 5 });
    expect(up.settings.fixed).toEqual({ op2: 3 });
    expect(up.settings.dutyCodeAliases!.ΧΧ).toBe('op3');
    expect(upgradeShared(up)).toBeNull();
    expect(moveSeats(fakeState(3))).toBeNull();
  });
  it('a duty check of an older version: the old ΣΒΕΝ codes still read', () => {
    const st = DEFAULT_SETTINGS;
    expect([
      readDuty('Θ1α', st),
      readDuty('Θ4α', st),
      readDuty('Θ2β', st),
      readDuty('Θ2', st),
      readDuty('ΟΠ3', st),
    ]).toEqual([
      { k: 'th1', kind: 'th' },
      { k: 'th4', kind: 'th' },
      { k: 'op2', kind: 'op' },
      { k: 'th2', kind: 'th' },
      { k: 'op3', kind: 'op' },
    ]);
  });
  it('the store: old data open with one list and the seats moved; an undo of an older action is upgraded again', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gidb-'));
    let st = new Store(dir, WASM);
    await st.open();
    const s = fakeState(6);
    st.commit({ ...s, settings: oldSettings(), guards: { [D]: { th5: 1 } } });
    st.close();
    st = new Store(dir, WASM);
    await st.open();
    expect(st.state.settings.rev).toBe(10);
    expect(st.state.guards[D]).toEqual({ op1: 1 });
    // an action that put back the old settings and an old seat (an undo patch of an older version)
    const patch = emptyPatch();
    patch.kv.put.push(['settings', oldSettings()]);
    patch.guard.put.push(['2026-10-14', { th6: 2 }]);
    st.revert(patch);
    expect(st.state.settings.rev).toBe(10);
    expect(st.state.settings.blocksSpen).toEqual([]);
    expect(st.state.guards['2026-10-14']).toEqual({ op2: 2 });
    st.close();
  });
  it('ΦΡΟΥΡΑ ΣΒΕΝ: the Οπλοφύλακες go in the 2nd table, also in an old template with two «ΘΑΛΑΜΟΦΥΛΑΚΕΣ» headings', async () => {
    const s = { ...fakeState(30), guards: { [D]: { th1: 1, op1: 2, op4: 3 } } };
    const cells = async (tpl: Buffer) =>
      (await (await Workbook.open((await fillFroura(tpl, s, D)).data)).sheet(0)).dump().cells;
    const now = await cells(T('froura.xlsx'));
    expect(now.J12).toBe('ΟΠΛΟΦΥΛΑΚΕΣ');
    const z = await JSZip.loadAsync(T('froura.xlsx'));
    const enc = (t: string) => [...t].map((c) => '&#' + c.charCodeAt(0) + ';').join('');
    const xml = await z.file('xl/worksheets/sheet1.xml')!.async('string');
    z.file(
      'xl/worksheets/sheet1.xml',
      xml.replace(
        '<c r="J12" s="15" t="inlineStr"><is><t>' + enc('ΟΠΛΟΦΥΛΑΚΕΣ'),
        '<c r="J12" s="15" t="inlineStr"><is><t>' + enc('ΘΑΛΑΜΟΦΥΛΑΚΕΣ'),
      ),
    );
    const old = await cells(await z.generateAsync({ type: 'nodebuffer' }));
    expect(old.J12).toBe('ΘΑΛΑΜΟΦΥΛΑΚΕΣ');
    for (const ref of ['C13', 'J13', 'J22', 'K13']) expect(old[ref], ref).toBe(now[ref]);
    expect(now.J13).toContain(s.people[1].last);
    expect(now.J22).toContain(s.people[2].last);
  });
});
