// The order of the «Όπλα» table for every column heading (Dimitris 12/12: all the columns sort).
// Purpose: `WeaponSort`, `SortFacts`, `rowSorter`.
// Does NOT: filter the rows (model/view.ts `weaponRows`) or draw the headings (ui/WeaponTable.tsx).
// Owner layer: renderer/pages/weapons (pure).
// Why: one rule for every column: the text the cell shows, the empty cells always last, then room and name.
// Covering test: test/weapons-sort.test.ts, test/weapons-page-view.test.ts.
import type { Person, Settings } from '../../../../shared/domain';
import { listOf, rankTxt } from '../../../../shared/ranks';
import { byRoomName } from '../../../../shared/rosterLists';
import { siOf } from '../../../../shared/si';
import { bySeat, inOutText, posKey, rackKey, weaponKey, type WeaponInfo } from '../../../../shared/weapons';

/** Sort key of the header buttons and its direction (1 up, -1 down). */
export interface WeaponSort {
  k: string;
  dir: number;
}

/** What some columns need beside the person. */
export interface SortFacts {
  info: WeaponInfo;
  lists: Settings['lists'];
  /** The text of the «Παρατήρηση» cell of a person. */
  note: (p: Person) => string;
}

const collator = new Intl.Collator('el', { sensitivity: 'base', numeric: true });

/** The rank as its place in the unit's list (lowest first), then the text with the origin; a rank not in the list goes after them. */
function rankValue(lists: Settings['lists']): (p: Person) => string {
  const at = new Map(listOf(lists, 'soldierRanks').map((r, i) => [r, i]));
  return (p) => (p.rank ? String(at.get(p.rank) ?? at.size).padStart(3, '0') + ' ' + rankTxt(p) : rankTxt(p));
}

/** The text a column sorts by; '' = an empty cell. `null`: the column has its own order (`rowSorter`). */
function cellText(k: string, f?: SortFacts): ((p: Person) => string) | null {
  if (k === 'rank') return rankValue(f?.lists);
  if (k === 'first') return (p) => p.first || '';
  if (k === 'asm') return (p) => p.asm || '';
  if (k === 'si') return (p) => (p.si ? siOf(p, f?.lists).text : '');
  if (k === 'type') return (p) => p.wtype || '';
  if (k === 'weapon') return (p) => weaponKey(p.weapon);
  if (k === 'wpos') return (p) => posKey(p.wpos);
  if (k === 'state') return (p) => (f ? inOutText(p, f.info) : '');
  if (k === 'note') return (p) => f?.note(p) ?? '';
  return null;
}

/**
 * The comparator of a sort key: the empty cells last in both directions, equal ones by room and name. The key
 * `room` (and an unknown one) = room and name, the order the screen opens with.
 * The value of a person is worked out once, not at every comparison.
 */
export function rowSorter(sort: WeaponSort, facts?: SortFacts): (a: Person, b: Person) => number {
  if (sort.k === 'rack')
    return (a, b) =>
      (rackKey(a.rack) ? 0 : 1) - (rackKey(b.rack) ? 0 : 1) || bySeat(a, b) * sort.dir || byRoomName(a, b);
  if (sort.k === 'last')
    return (a, b) => (collator.compare(a.last, b.last) || collator.compare(a.first, b.first)) * sort.dir;
  const value = cellText(sort.k, facts);
  if (!value) return (a, b) => byRoomName(a, b) * sort.dir;
  const seen = new Map<number, string>();
  const of = (p: Person) => {
    const v = seen.get(p.id) ?? value(p);
    seen.set(p.id, v);
    return v;
  };
  return (a, b) => {
    const x = of(a);
    const y = of(b);
    return (x ? 0 : 1) - (y ? 0 : 1) || collator.compare(x, y) * sort.dir || byRoomName(a, b);
  };
}
