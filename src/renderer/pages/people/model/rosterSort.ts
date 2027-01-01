// The order of the «Δυναμολόγιο» list: the sort of every heading, what a click on a heading does and its arrow.
// Purpose: `sortRows` (any column, empty cells last), `nextSort`, `ariaSort`, `sortArrow`, `DEF_SORT`.
// Does NOT: filter the people or know the columns (model/view.ts, which re-exports this file), hold state.
// Owner layer: renderer/pages/people. Why: apart from view.ts because of the limit of 400 lines.
// Covering test: test/people-page-view.test.ts.
import type { Person, Status } from '../../../../shared/domain';
import { statusKind } from '../../../../shared/rosterLists';
import type { UserLists } from '../../../../shared/ranks';
import { siOf } from '../../../../shared/si';
import { collator } from '../../../../shared/text';
import { byCell, rankCell } from '../../../shared/lib/colSort';

/** The sort kept in the route params: column key and direction (1 up, -1 down). */
export type SortState = { k: string; dir: number };

/** The status a person shows in the «Άδεια» / «Ποινή» column. */
type StOf = (p: Person) => Status | undefined;

/** Sort of a fresh screen: by last name, A to Z. */
export const DEF_SORT: SortState = { k: 'last', dir: 1 };

/** The value of the «Άδεια» / «Ποινή» cell for its sort: what it is, then the day it starts (`stTxt` shows dd/mm). */
export const stSort = (st: Status | undefined, lists?: UserLists): string =>
  st ? `${statusKind(st, lists)} ${st.from}` : '';

/** The value a column sorts by; '' = an empty cell (ΔΝ: yes first; the Σ.Ι. only when the person has one, as shown). */
const sortValue = (k: string, lists?: UserLists, stOf?: StOf): ((p: Person) => string) => {
  if (k === 'rank') return rankCell(lists);
  if (k === 'st') return (p) => stSort(stOf?.(p), lists);
  if (k === 'dn') return (p) => (p.dn ? '0' : '1');
  if (k === 'si') return (p) => (p.si ? siOf(p, lists).text : '');
  return (p) => String((p as unknown as Record<string, unknown>)[k] ?? '');
};

const byName = (a: Person, b: Person): number => collator.compare(a.last, b.last) || collator.compare(a.first, b.first);

/**
 * The rows in the chosen order. A search on the default sort keeps the order the search gave (best match first).
 * @param list - the filtered people
 * @param sort - column and direction
 * @param searching - true while the search box has text
 * @param stOf - the status of the «Άδεια» / «Ποινή» column, for its sort
 */
export function sortRows(
  list: Person[],
  sort: SortState,
  searching: boolean,
  lists?: UserLists,
  stOf?: StOf,
): Person[] {
  if (searching && sort.k === 'last' && sort.dir === 1) return list;
  if (sort.k === 'last') return [...list].sort((a, b) => byName(a, b) * sort.dir);
  return [...list].sort(byCell(sortValue(sort.k, lists, stOf), sort.dir, byName));
}

/**
 * The sort after a click on a heading: same column flips the direction, another column starts upwards; «Α/Α» (only the
 * number of the row) goes back to the sort of a fresh screen.
 */
export const nextSort = (sort: SortState, k: string): SortState =>
  k === 'aa' ? DEF_SORT : sort.k === k ? { k, dir: -sort.dir } : { k, dir: 1 };

/** `aria-sort` of a heading button. */
export const ariaSort = (sort: SortState, k: string): 'ascending' | 'descending' | 'none' =>
  sort.k === k ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none';

/** The ▲ / ▼ after the heading of the sorted column. */
export const sortArrow = (sort: SortState, k: string): string => (sort.k === k ? (sort.dir > 0 ? ' ▲' : ' ▼') : '');
