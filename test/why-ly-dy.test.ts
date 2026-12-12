// «Γιατί αυτός;» of the Λ/Υ and the Δ/Υ: the name and the count of the seat he is in, never the key «ly» (Dimitris 12/12). Fake names only.
import { describe, expect, it } from 'vitest';
import type { AppState } from '../src/shared/domain';
import { whyText } from '../src/shared/rules';
import { fakeState } from './fixtures';

const D = '2026-12-14';
const st = (x: Partial<AppState> = {}): AppState => ({
  ...fakeState(30),
  dutyLog: {},
  statuses: [],
  guards: {
    '2026-12-08': { ly: 7 },
    '2026-12-09': { ly: 7 },
    '2026-12-10': { dy: 7 },
    [D]: { ly: 7, dy: 8 },
  },
  ...x,
});

describe('whyText for Λ/Υ and Δ/Υ', () => {
  it('counts only the seat he is in', () => {
    expect(whyText(st(), D, 'ly')).toContain('Λ/Υ 2 φορές πριν');
    expect(whyText(st({ guards: { ...st().guards, [D]: { dy: 7 } } }), D, 'dy')).toContain('Δ/Υ 1 φορά πριν');
  });
  it('first time in this seat', () => {
    expect(whyText(st(), D, 'dy')).toContain('πρώτη φορά Δ/Υ');
  });
  it('previous duties do not say which of the two: the total of both', () => {
    expect(whyText(st({ baseline: { 7: { ly: 4 } } }), D, 'ly')).toContain('Λ/Υ ή Δ/Υ 7 φορές πριν');
  });
  it('never writes the key', () => {
    for (const k of ['ly', 'dy']) expect(whyText(st(), D, k)).not.toMatch(/\b(ly|dy)\b/);
  });
});
