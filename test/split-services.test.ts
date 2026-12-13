// ΣΒΕΝ and ΣΠΕΝ apart (Dimitris 13/12): a service with its own settings in one form («Ξεχωριστή σε αυτή τη φρουρά»,
// BlockDef.ownIn: e.g. 6 cooks in ΣΒΕΝ, 5 in ΣΠΕΝ) and a service made for one form only (BlockDef.onlyIn), whose codes
// may be the codes of a service of another form. Fake names only.
import { describe, it, expect } from 'vitest';
import { apply, type Ctx } from '../src/shared/commands';
import { blocksOf, everyBlock, type AppState, type Settings } from '../src/shared/domain';
import { codeErrors, readDuty } from '../src/shared/codes';
import { codeProblem, proposeCode } from '../src/core/duty/newCode';
import { allPosts, postsOf } from '../src/shared/rules';
import { fakeState } from './fixtures';

const D = '2026-10-12';
let seq = 0;
const ctx: Ctx = { today: D, newId: () => 'a' + ++seq };
const run = (s: AppState, c: Parameters<typeof apply>[1]) => apply(s, c, ctx).state;
const mg = (st: Settings, ph: string) => blocksOf(st, ph).find((b) => b.id === 'mg')!;
const codes = (st: Settings, ph: string, id = 'mg') =>
  blocksOf(st, ph)
    .find((b) => b.id === id)!
    .posts.map((p) => p.code);
const cooks = (s: AppState, ph: string, n: number) =>
  run(s, { t: 'editBlock', phase: ph, id: 'mg', name: 'Μαγειρεία', n, hrs: {} });
const split = (s: AppState, ph: string) => run(s, { t: 'splitBlock', phase: ph, id: 'mg' });
const gate = (s: AppState, ph: string, code: string) =>
  run(s, {
    t: 'addBlock',
    phase: ph,
    name: 'Πύλη',
    kind: 'other',
    armed: false,
    n: 1,
    hrs: '24ωρη',
    codes: [code],
    here: true,
  });

describe('a service with its own settings in a form (ownIn)', () => {
  it('6 cooks in ΣΒΕΝ, 5 in ΣΠΕΝ: the 5 keep their keys and codes, the 6th is only in ΣΒΕΝ', () => {
    const s = cooks(split(fakeState(10), 'sven'), 'sven', 6);
    expect(codes(s.settings, 'sven')).toEqual(['Μ1', 'Μ2', 'Μ3', 'Μ4', 'Μ5', 'Μ6']);
    expect(codes(s.settings, 'spen')).toEqual(['Μ1', 'Μ2', 'Μ3', 'Μ4', 'Μ5']);
    expect(
      mg(s.settings, 'sven')
        .posts.slice(0, 5)
        .map((p) => p.k),
    ).toEqual(mg(s.settings, 'spen').posts.map((p) => p.k));
    const k6 = mg(s.settings, 'sven').posts[5].k;
    expect(postsOf({ ...s.settings, phase: 'sven' }).some((p) => p.k === k6)).toBe(true);
    expect(postsOf({ ...s.settings, phase: 'spen' }).some((p) => p.k === k6)).toBe(false);
    // the post of one form only is still a post of the unit (history, the duty check)
    expect(allPosts({ ...s.settings, phase: 'spen' }).some((p) => p.k === k6)).toBe(true);
    expect(everyBlock(s.settings).filter((b) => b.id === 'mg')).toHaveLength(2);
    expect(codeErrors(s.settings)).toEqual([]);
  });
  it('an edit in the other form changes only that form; «Κλειστή» in one form keeps the own settings', () => {
    let s = cooks(split(fakeState(10), 'sven'), 'sven', 6);
    s = cooks(s, 'spen', 4);
    // fewer cooks: the 5th post stays, hidden (as always), in ΣΠΕΝ only
    expect(mg(s.settings, 'spen').posts.filter((p) => !p.hidden)).toHaveLength(4);
    expect(mg(s.settings, 'sven').posts).toHaveLength(6);
    s = run(s, { t: 'setBlock', phase: 'sven', id: 'mg', patch: { hidden: true } });
    expect(mg(s.settings, 'sven').hidden).toBe(true);
    expect(mg(s.settings, 'spen').hidden).toBeFalsy();
    s = run(s, { t: 'setBlock', phase: 'sven', id: 'mg', patch: { hidden: false } });
    expect(mg(s.settings, 'sven').posts).toHaveLength(6);
    expect(mg(s.settings, 'sven').hidden).toBeFalsy();
  });
  it('the split itself changes nothing that a form shows; it is refused twice, for the Λ/Υ and before rev 9', () => {
    const s0 = fakeState(10);
    const s = split(s0, 'spen');
    const shown = (st: Settings, ph: string) => blocksOf(st, ph).map(({ ownIn: _o, ...b }) => b);
    expect(shown(s.settings, 'spen')).toEqual(shown(s0.settings, 'spen'));
    expect(shown(s.settings, 'sven')).toEqual(shown(s0.settings, 'sven'));
    expect(() => split(s, 'spen')).toThrow(/ήδη δικές της/);
    expect(() => run(s0, { t: 'splitBlock', phase: 'spen', id: 'ly' })).toThrow(/Λ\/Υ/);
    expect(() => split({ ...s0, settings: { ...s0.settings, rev: 8 } }, 'spen')).toThrow();
  });
  it('a new form copied from ΣΒΕΝ gets the own settings of ΣΒΕΝ', () => {
    let s = cooks(split(fakeState(10), 'sven'), 'sven', 6);
    s = run(s, { t: 'addPhase', name: 'ΑΣΚΗΣΗ', from: 'sven' });
    const own = s.settings.phases!.at(-1)!.id;
    expect(mg(s.settings, own).posts).toHaveLength(6);
  });
});

describe('a service made for one form only (onlyIn)', () => {
  it('is not in the other form, and the same code may be used there', () => {
    let s = gate(fakeState(10), 'spen', 'Π1');
    const spenGate = blocksOf(s.settings, 'spen').find((b) => b.name === 'Πύλη')!;
    expect(spenGate.onlyIn).toEqual(['spen']);
    expect(spenGate.hidden).toBeFalsy();
    expect(blocksOf(s.settings, 'sven').find((b) => b.id === spenGate.id)!.hidden).toBe(true);
    expect(codeProblem(s.settings, 'Π1', 1, 'sven')).toBe('');
    expect(codeProblem(s.settings, 'Π1', 1, 'spen')).toMatch(/υπάρχει ήδη/);
    // a service of every form still may not take it
    expect(codeProblem(s.settings, 'Π1', 1)).toMatch(/υπάρχει ήδη/);
    expect(proposeCode(s.settings, 'Πύλη', 1, 'sven')).toBe('Π1');
    s = gate(s, 'sven', 'Π1');
    const svenGate = s.settings.blocks.find((b) => b.name === 'Πύλη' && b.id !== spenGate.id)!;
    expect(codes(s.settings, 'sven', svenGate.id)).toEqual(['Π1']);
    expect(codeErrors(s.settings)).toEqual([]);
    // the check reads the code as the post of the form in force
    expect(readDuty('Π1', { ...s.settings, phase: 'spen' })).toEqual({ k: spenGate.posts[0].k, kind: 'other' });
    expect(readDuty('Π1', { ...s.settings, phase: 'sven' })).toEqual({ k: svenGate.posts[0].k, kind: 'other' });
  });
  it('a code of a common service is still a clash', () => {
    const s = gate(fakeState(10), 'spen', 'Π1');
    expect(codeProblem(s.settings, 'Μ1', 1, 'spen')).toMatch(/υπάρχει ήδη/);
    expect(codeProblem(s.settings, 'Μ1', 1, 'sven')).toMatch(/υπάρχει ήδη/);
  });
  it('a new form copied from ΣΠΕΝ has it too', () => {
    let s = gate(fakeState(10), 'spen', 'Π1');
    s = run(s, { t: 'addPhase', name: 'ΑΣΚΗΣΗ', from: 'spen' });
    const own = s.settings.phases!.at(-1)!.id;
    expect(blocksOf(s.settings, own).find((b) => b.name === 'Πύλη')!.hidden).toBeFalsy();
  });
});
