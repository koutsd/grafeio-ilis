// Column widths the user drags on the tables Οπλισμός, Στρατιώτες, Στελέχη, Οχήματα (Dimitris 11/12).
// Covers the pure rules of src/renderer/shared/lib/colWidths.ts and the keys of the tables whose columns change.
import { describe, expect, it } from 'vitest';
import {
  MIN_COL,
  clampW,
  colsStyle,
  gridTokens,
  minWith,
  stickyLefts,
  tokenPx,
  withWidths,
} from '../src/renderer/shared/lib/colWidths';
import { gridKeys, gridOf } from '../src/renderer/pages/people/model/view';
import { cadreKeys, gridAll, gridLv } from '../src/renderer/pages/cadre/model/view';
import { GRID } from '../src/renderer/pages/weapons/model/layout';
import { LINE_GRID, LINE_KEYS, LINE_MIN_W } from '../src/renderer/pages/vehicles/ui/VehicleLine';

describe('colWidths', () => {
  it('splits a grid on the spaces outside brackets', () => {
    expect(gridTokens(' 26px minmax(120px, 1fr)  40px ')).toEqual(['26px', 'minmax(120px, 1fr)', '40px']);
  });

  it('reads the px a column takes at least', () => {
    expect(tokenPx('40px')).toBe(40);
    expect(tokenPx('minmax(120px,1fr)')).toBe(120);
    expect(tokenPx('1fr')).toBe(0);
  });

  it('puts the user widths by key, and ignores keys the table no longer has', () => {
    expect(withWidths('10px 1fr 30px', ['a', 'b', 'c'], { b: 200, gone: 99 })).toBe('10px 200px 30px');
    expect(withWidths('10px 1fr 30px', undefined, { 2: 50 })).toBe('10px 1fr 50px');
    expect(withWidths('10px 1fr', undefined, undefined)).toBe('10px 1fr');
  });

  it('keeps a width between MIN_COL and the max, in whole px', () => {
    expect(clampW(3)).toBe(MIN_COL);
    expect(clampW(80.6)).toBe(81);
    expect(withWidths('40px', undefined, { 0: 1 })).toBe(`${MIN_COL}px`);
  });

  it('moves the minimum width by what each set column gained or lost', () => {
    expect(minWith('40px minmax(100px,1fr)', 160, undefined, { 0: 60, 1: 80 })).toBe(160 + 20 - 20);
    expect(minWith('40px', 60, undefined, undefined)).toBe(60);
  });

  it('gives the left edges of the columns that stay in place', () => {
    expect(stickyLefts('26px 30px 58px minmax(120px,1fr) 66px', 4)).toEqual([0, 26, 56, 114]);
    const first = gridTokens(GRID).map(tokenPx);
    const st = colsStyle(withWidths(GRID, undefined, { 1: 50 }), 4) as Record<string, string>;
    expect(st['--sticky-2']).toBe(`${first[0]}px`);
    expect(st['--sticky-3']).toBe(`${first[0] + 50}px`);
    expect(st['--cols']).toContain(`${first[0]}px 50px`);
  });

  it('has one key per column of the soldiers table, in every layout', () => {
    const lays: [boolean, boolean, boolean, boolean, boolean][] = [
      [false, false, false, false, false],
      [true, true, false, false, false],
      [false, true, true, true, false],
      [true, false, true, false, true],
    ];
    const bad = lays.filter(([n, st, u, sub, noPR]) => {
      const ks = gridKeys(n, st, u, sub, noPR);
      return gridTokens(gridOf(n, st, u, sub, noPR)[0]).length !== ks.length || new Set(ks).size !== ks.length;
    });
    expect(bad).toEqual([]);
  });

  it('has one key per column of the vehicles, and a least width that is their sum', () => {
    expect(LINE_KEYS).toHaveLength(gridTokens(LINE_GRID).length);
    expect(gridTokens(LINE_GRID).reduce((n, t) => n + tokenPx(t), 0)).toBe(LINE_MIN_W);
  });

  it('has one key per column of the cadre table; a new kind of leave moves no width', () => {
    expect(cadreKeys(['a', 'b'], false)).toHaveLength(gridTokens(gridLv(2)).length);
    expect(cadreKeys(['a'], true)).toHaveLength(gridTokens(gridAll(1)).length);
    const two = withWidths(gridLv(1), cadreKeys(['a'], false), { st: 300, act: 200 });
    const three = withWidths(gridLv(2), cadreKeys(['a', 'b'], false), { st: 300, act: 200 });
    expect(gridTokens(two)[9]).toBe('300px');
    expect(gridTokens(three)[9]).toBe('300px');
    expect(gridTokens(three).at(-1)).toBe('200px');
  });
});
