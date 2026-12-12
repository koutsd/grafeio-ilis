// Sort of a table by the column whose heading the user pressed (Dimitris 12/12: «Όπλα» and «Στρατιώτες», every column).
// Purpose: `byCell` (the comparator), `rankCell` (the value of the «Βαθμός» column).
// Does NOT: know the columns of a table (pages/weapons/model/sort.ts and pages/people/model/view.ts do).
// Owner layer: renderer/shared/lib (pure). Why: both tables follow one rule: numbers as numbers, the empty cells last.
// Covering test: test/weapons-sort.test.ts, test/people-page-view.test.ts.
import type { Person, Settings } from '../../../shared/domain';
import { listOf, rankTxt } from '../../../shared/ranks';

const collator = new Intl.Collator('el', { sensitivity: 'base', numeric: true });

/** The rank as its place in the unit's list (lowest first), then the text with the origin; a rank not in the list goes after them. */
export function rankCell(lists: Settings['lists']): (p: Person) => string {
  const at = new Map(listOf(lists, 'soldierRanks').map((r, i) => [r, i]));
  return (p) => (p.rank ? String(at.get(p.rank) ?? at.size).padStart(3, '0') + ' ' + rankTxt(p) : rankTxt(p));
}

/**
 * The comparator of a column: the empty cells ('') last in both directions, equal ones by `tie` (never flipped).
 * The value of a person is worked out once, not at every comparison.
 * @param dir - 1 up, -1 down
 */
export function byCell(
  value: (p: Person) => string,
  dir: number,
  tie: (a: Person, b: Person) => number,
): (a: Person, b: Person) => number {
  const seen = new Map<number, string>();
  const of = (p: Person) => {
    const v = seen.get(p.id) ?? value(p);
    seen.set(p.id, v);
    return v;
  };
  return (a, b) => {
    const x = of(a);
    const y = of(b);
    return (x ? 0 : 1) - (y ? 0 : 1) || collator.compare(x, y) * dir || tie(a, b);
  };
}
