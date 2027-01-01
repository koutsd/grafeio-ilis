// The table of the «Όπλα» tab: the empty card, or the virtual list of rows with its sticky header.
// Purpose: `weaponTable(s)`: one `WRow` per person, drawn only for the rows in view (`VirtualList`), and the header with
//   the select-all tick and the sort buttons.
// Does NOT: hold state (`s` comes from model/useWeapons.ts). A plain function called as `{weaponTable(s)}`.
// Owner layer: renderer/pages/weapons. Why: moved verbatim from screens/weapons.ts (Phase 6); the `VirtualList` props, the
//   `resetKey` and the arguments of `WRow` are unchanged, so the `memo` rows hold on a keystroke in the search.
// Covering test: test/perf.test.ts (rows in the page), test/screens-main.test.ts.
import type { CSSProperties } from 'react';
import { Button, ColResizer, VirtualList, useColWidths, type ColWidths } from '../../../shared/ui';
import { COLS, colsStyle } from '../../../shared/lib/colWidths';
import { dm } from '../../../../shared/dates';
import type { Asset } from '../../../../core/model/assets';
import type { Person } from '../../../../shared/domain';
import { GRID, GRID_MIN, ROW_H, WHEAD } from '../model/layout';
import type { WeaponsApi } from '../model/useWeapons';
import { WRow } from './WRow';
import { XRow } from './XRow';
import { dutyShows } from '../../../shared/lib/dutyShows';

/** The sort after a press on a heading: again = the other way; «Α/Α» (only the number of the row) = the order the screen opens with. */
function nextSort(sort: WeaponsApi['sort'], k: string) {
  if (k === 'aa') return { k: 'room', dir: 1 };
  return { k, dir: sort.k === k ? -sort.dir : 1 };
}

/** A sortable column header; a title that does not fit is cut with «…» (`.whead__t`), `tip` = what the column holds. */
function sortHead(s: WeaponsApi, k: string, l: string, tip?: string) {
  const { sort, nav } = s;
  return (
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: frozen DOM, aria-sort on a header button as before
    <button
      key={k}
      type="button"
      data-tip={tip ? l + ' · ' + tip : l}
      aria-sort={sort.k === k ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none'}
      onClick={() => nav.set({ wsort: nextSort(sort, k) })}
    >
      <span className="whead__t">{l}</span>
      {sort.k === k && <span className="whead__dir">{sort.dir > 0 ? '▲' : '▼'}</span>}
    </button>
  );
}

/** The header row: select-all, the sort buttons and the column names. */
function tableHead(s: WeaponsApi, cw: ColWidths) {
  const { allSel, setSel, tickable, date, today } = s;
  const { guard } = dutyShows(s.state.settings);
  return (
    // biome-ignore lint/a11y/useFocusableInteractive: frozen DOM, a div with role="row" as before
    // biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with an ARIA role as before
    <div className="ptable__head" role="row" style={{ gridTemplateColumns: COLS }}>
      <span>
        <input
          type="checkbox"
          className="ui-check"
          aria-label="Επιλογή όλων"
          data-tip="Όλοι όσοι φαίνονται (π.χ. ένας ουλαμός για ΕΚΠ). Το ΕΚΤΟΣ και το ΕΝΤΟΣ πιάνουν μόνο όσους μπορούν. Shift-κλικ σε δύο γραμμές τσεκάρει ό,τι είναι ανάμεσα."
          checked={allSel}
          onChange={() =>
            setSel((sel) =>
              allSel
                ? new Set([...sel].filter((id) => !tickable.some((p) => p.id === id)))
                : new Set([...sel, ...tickable.map((p) => p.id)]),
            )
          }
        />
      </span>
      {sortHead(s, 'aa', 'Α/Α', 'πάτα για την αρχική σειρά: θάλαμος και όνομα')}
      {sortHead(s, 'rank', 'Βαθμός')}
      {sortHead(s, 'last', 'Επώνυμο')}
      {sortHead(s, 'first', 'Όνομα')}
      {sortHead(s, 'asm', 'ΑΣΜ')}
      {sortHead(s, 'room', 'Θάλαμος')}
      {sortHead(s, 'si', 'Σ.Ι.')}
      {sortHead(s, 'type', 'Τύπος', 'από τη λίστα «Τύποι όπλων» (Ρυθμίσεις › Λίστες)')}
      {sortHead(s, 'weapon', 'Αριθμός όπλου')}
      {sortHead(
        s,
        'state',
        'Κατάσταση όπλου' + (date !== today && guard ? ' · υπηρεσίες ' + dm(date) : ''),
        'ΕΝΤΟΣ ή ΕΚΤΟΣ οπλοβαστού τώρα, και γιατί. Πάτα ΕΚΤΟΣ ή ΕΝΤΟΣ στη γραμμή· η ώρα μπαίνει μόνη της και αλλάζει.' +
          (guard ? ' Ένοπλη υπηρεσία: εκτός αυτόματα.' : ''),
      )}
      {sortHead(s, 'rack', 'Οπλοβαστός')}
      {sortHead(s, 'wpos', 'Θέση', 'του όπλου, ό,τι θέλεις να γράψεις (γράφεται με κεφαλαία και στο Excel)')}
      {sortHead(s, 'note', 'Παρατήρηση')}
      <ColResizer acts={cw.acts} grid={cw.grid} />
    </div>
  );
}

type Item = { p: Person; ri: number; a?: Asset };

/** One row of the list: the line of a person (`WRow`), or under it a second weapon (`XRow`). */
function weaponLine(s: WeaponsApi, it: Person | Item, k: number, style: CSSProperties) {
  const { items, info } = s;
  if (items && (it as Item).a)
    return (
      <XRow
        key={(it as Item).p.id + ':' + (it as Item).a!.id}
        p={(it as Item).p}
        a={(it as Item).a!}
        info={info}
        style={style}
        onOpen={s.openP}
      />
    );
  const p: Person = items ? (it as Item).p : (it as Person);
  const i: number = items ? (it as Item).ri : k;
  return (
    <WRow
      key={p.id}
      p={p}
      i={i}
      style={style}
      selected={s.sel.has(p.id)}
      info={info}
      pm={s.pm}
      types={s.types}
      lists={s.lists}
      statuses={s.shownSts}
      date={s.date}
      reset={s.reset}
      onToggle={s.toggle}
      onOpen={s.openP}
      save={s.save}
      commit={s.commit}
      paste={s.paste}
    />
  );
}

/** Id of the «Όπλα» table in `grafeio.prefs` `colW` (the column widths the user set). */
export const WEAPON_COLS = 'weapons';

/** The table with the widths the user set; the first 4 columns stay in place in a sideways scroll (`--sticky-N`). */
function WeaponGrid({ s }: { s: WeaponsApi }) {
  const { rows, items, height, filter, dq, unit, room, sort } = s;
  const cw = useColWidths(WEAPON_COLS, GRID, GRID_MIN);
  return (
    // biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with an ARIA role as before
    <div
      className="ptable ptable--weapons"
      role="table"
      aria-rowcount={items ? items.length : rows.length}
      data-itemof={items ? items.flatMap((x, k) => (x.a ? [] : [k])).join(',') : undefined}
      style={colsStyle(cw.grid, 4)}
    >
      <VirtualList
        className="weapons__body"
        items={items || rows}
        rowHeight={ROW_H}
        height={height + WHEAD}
        headHeight={WHEAD}
        minWidth={cw.min}
        head={tableHead(s, cw)}
        resetKey={filter + '|' + dq + '|' + unit + '|' + room + '|' + JSON.stringify(sort)}
        renderRow={(it: Person | Item, k: number, style: CSSProperties) => weaponLine(s, it, k, style)}
      />
    </div>
  );
}

/** The rows, or a card saying why there are none. */
export function weaponTable(s: WeaponsApi) {
  const { rows, dq, unit, room, clear, empty } = s;
  if (rows.length === 0)
    return (
      <div className="ui-card empty">
        {dq.trim() || unit !== 'all' || room != null ? (
          <>
            {'Κανείς δεν ταιριάζει. '}
            <Button variant="link" onClick={clear}>
              Καθάρισε αναζήτηση και φίλτρα
            </Button>
          </>
        ) : (
          empty
        )}
      </div>
    );
  return <WeaponGrid s={s} />;
}
