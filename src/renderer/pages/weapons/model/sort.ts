// The order of the «Όπλα» table for every column heading (Dimitris 12/12: all the columns sort).
// Purpose: `WeaponSort`, `SortFacts`, `rowSorter`.
// Does NOT: filter the rows (model/view.ts `weaponRows`) or draw the headings (ui/WeaponTable.tsx).
// Owner layer: renderer/pages/weapons (pure).
// Why: one rule for every column: the text the cell shows, the empty cells always last, then room and name.
// Covering test: test/weapons-sort.test.ts, test/weapons-page-view.test.ts.
import type { Person, Settings } from '../../../../shared/domain';
import { collator } from '../../../../shared/text';
import { byCell, rankCell } from '../../../shared/lib/colSort';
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

/** The text a column sorts by; '' = an empty cell. `null`: the column has its own order (`rowSorter`). */
function cellText(k: string, f?: SortFacts): ((p: Person) => string) | null {
  if (k === 'rank') return rankCell(f?.lists);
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
 */
export function rowSorter(sort: WeaponSort, facts?: SortFacts): (a: Person, b: Person) => number {
  if (sort.k === 'rack')
    return (a, b) =>
      (rackKey(a.rack) ? 0 : 1) - (rackKey(b.rack) ? 0 : 1) || bySeat(a, b) * sort.dir || byRoomName(a, b);
  if (sort.k === 'last')
    return (a, b) => (collator.compare(a.last, b.last) || collator.compare(a.first, b.first)) * sort.dir;
  const value = cellText(sort.k, facts);
  if (!value) return (a, b) => byRoomName(a, b) * sort.dir;
  return byCell(value, sort.dir, byRoomName);
}
