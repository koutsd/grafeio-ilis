// Every column of the «Όπλα» table sorts (Dimitris 12/12): the empty cells always last, equal ones by room and name.
import { describe, expect, it } from 'vitest';
import type { Person } from '../src/shared/domain';
import { rowSorter, type SortFacts } from '../src/renderer/pages/weapons/model/sort';
import { noteText } from '../src/renderer/pages/weapons/model/view';
import { weaponInfo } from '../src/shared/weapons';
import { listOf } from '../src/shared/ranks';
import { fakeState } from './fixtures';

const base = fakeState(4);
const ranks = listOf(base.settings.lists, 'soldierRanks');
const set = (over: Partial<Person>[]) => base.people.map((p, i) => ({ ...p, active: true, room: 1, ...over[i] }));
const idsBy = (people: Person[], k: string, dir: number, over: Partial<SortFacts> = {}) => {
  const facts: SortFacts = {
    info: weaponInfo({ ...base, people }, '2026-11-02'),
    lists: base.settings.lists,
    note: () => '',
    ...over,
  };
  return [...people].sort(rowSorter({ k, dir }, facts)).map((p) => people.indexOf(p));
};

describe('sort of the weapons table', () => {
  it.each([
    ['first', [{ first: 'ΓΑΜΑ' }, { first: 'ΑΛΦΑ' }, { first: '' }, { first: 'ΒΗΤΑ' }]],
    ['asm', [{ asm: '300' }, { asm: '20' }, { asm: '' }, { asm: '100' }]],
    ['type', [{ wtype: 'M16' }, { wtype: 'G3' }, { wtype: '' }, { wtype: 'M4' }]],
    ['wpos', [{ wpos: '10' }, { wpos: '2' }, { wpos: '' }, { wpos: '9' }]],
    ['si', [{ si: 'Ι3' }, { si: 'Ι1' }, { si: '' }, { si: 'Ι2' }]],
    ['rank', [{ rank: ranks[2] }, { rank: ranks[0] }, { rank: '' }, { rank: ranks[1] }]],
  ] as [string, Partial<Person>[]][])('%s: up, down, and the empty one last both times', (k, over) => {
    const people = set(over);
    expect(idsBy(people, k, 1)).toEqual([1, 3, 0, 2]);
    expect(idsBy(people, k, -1)).toEqual([0, 3, 1, 2]);
  });

  it('puts the state of the weapon and the remarks in the order of the text they show', () => {
    const people = set([{ weapon: '1' }, { weapon: '' }, { weapon: '3' }, { weapon: '4' }]);
    expect(idsBy(people, 'state', 1).at(-1)).toBe(1);
    const text = ['Β', '', 'Α', 'Γ'];
    expect(idsBy(people, 'note', 1, { note: (p) => text[people.indexOf(p)] })).toEqual([2, 0, 3, 1]);
  });

  it('«Θάλαμος» = the order the screen opens with: room and name', () => {
    const people = set([{ room: 3 }, { room: 1 }, { room: 4 }, { room: 2 }]);
    expect(idsBy(people, 'room', 1)).toEqual([1, 3, 0, 2]);
  });

  it('the text of the remarks: the warnings first, then «αυτόματα» and the status; nothing = empty', () => {
    const of = (n: object) => noteText(n as Parameters<typeof noteText>[0]);
    expect(of({ items: [] })).toBe('');
    expect(of({ items: [{ text: 'ΔΙΠΛΟΣ' }], autoTip: 'x', hint: { text: 'ΑΔΕΙΑ' } })).toBe('ΔΙΠΛΟΣ αυτόματα ΑΔΕΙΑ');
  });
});
