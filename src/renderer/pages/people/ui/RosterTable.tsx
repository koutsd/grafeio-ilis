// The table of «Στρατιώτες › Λίστα» on a desktop: the sortable headings, the column widths the user set and the virtual rows.
// Purpose: `RosterTable` (moved out of PeopleList.tsx, which was at its size limit), `PEOPLE_COLS`.
// Does NOT: hold the state of the list (model/usePeople.ts) or draw the phone cards (PeopleList.tsx `cards`).
// Owner layer: renderer/pages/people. Why: the columns can be widened by hand (Dimitris 11/12); the rows read the grid
//   from `--cols`, so a drag redraws no `memo` row.
// Covering test: test/screens-*.test.ts (markup), test/col-widths.test.ts.
import { ColResizer, VirtualList, useColWidths } from '../../../shared/ui';
import { COLS, colsStyle } from '../../../shared/lib/colWidths';
import type { Person } from '../../../../shared/domain';
import type { usePeople } from '../model/usePeople';
import { HEAD_KEYS, ariaSort, colsOf, gridKeys, gridOf, nextSort, sortArrow } from '../model/view';
import { PersonRow } from './PersonRow';

type PeopleModel = ReturnType<typeof usePeople>;

/** Id of the soldiers' table in `grafeio.prefs` `colW` (widths by column key, `gridKeys`). */
export const PEOPLE_COLS = 'people';

// A sortable heading button; a title that does not fit is cut with «…» and the arrow stays in view (`.whead__t`).
function heading(m: PeopleModel, k: string, l: string, tip = l) {
  const { sort, nav } = m;
  const arrow = sortArrow(sort, k).trim();
  return (
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: frozen DOM, aria-sort on the heading button as before
    <button
      key={k}
      type="button"
      data-tip={tip}
      aria-sort={ariaSort(sort, k)}
      onClick={() => nav.set({ sort: nextSort(sort, k) })}
    >
      <span className="whead__t">{l}</span>
      {arrow && <span className="whead__dir">{arrow}</span>}
    </button>
  );
}

/** The desktop table: its sortable headings, the handles of the column widths and the virtual rows. */
export function RosterTable({ m }: { m: PeopleModel }) {
  const { rows, height, rowH, stOf, lists, open, narrow, withSt, filter, unit, room, dq, sort, nav, marks } = m;
  const { unitMode, withSub, noPR, date } = m;
  const [base, baseMin] = gridOf(narrow, withSt, unitMode, withSub, noPR, m.all, m.noCols);
  const cw = useColWidths(PEOPLE_COLS, base, baseMin, gridKeys(narrow, withSt, unitMode, withSub, noPR, m.noCols));
  const cols = colsOf(narrow, unitMode, withSub, noPR, m.all ? m.subHead : undefined, m.noCols);
  return (
    // biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with role="table" as before
    <div className="ptable ptable--roster" role="table" aria-rowcount={rows.length} style={colsStyle(cw.grid)}>
      <div style={{ overflowX: 'auto' }}>
        <div style={{ minWidth: cw.min + 'px' }}>
          {/* biome-ignore lint/a11y/useFocusableInteractive: frozen DOM, the header row is not focusable */}
          {/* biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with role="row" as before */}
          <div className="ptable__head" role="row" style={{ gridTemplateColumns: COLS }}>
            {heading(m, 'aa', 'Α/Α', 'Α/Α · πάτα για την αρχική σειρά: επώνυμο και όνομα')}
            {cols.filter(([k]) => HEAD_KEYS.includes(k)).map(([k, l]) => heading(m, k, l))}
            {withSt && heading(m, 'st', filter === 'leave' ? 'Άδεια' : 'Ποινή')}
            {cols.filter(([k]) => !HEAD_KEYS.includes(k)).map(([k, l]) => heading(m, k, l))}
            <ColResizer acts={cw.acts} grid={cw.grid} />
          </div>
          <VirtualList
            items={rows}
            rowHeight={rowH}
            height={height}
            resetKey={filter + '|' + unit + '|' + room + '|' + dq + '|' + sort.k + sort.dir}
            renderRow={(p: Person, i, style) => (
              <PersonRow
                key={p.id}
                p={p}
                n={i + 1}
                odd={i % 2 === 1}
                style={style}
                grid={COLS}
                narrow={narrow}
                noPR={noPR}
                unit={unitMode}
                withSub={withSub}
                day={date}
                st={stOf(p)}
                lists={lists}
                selected={nav.params.person === p.id}
                nm={marks.get('p' + p.id)}
                onOpen={open}
                pick={m.pick.picking}
                ticked={m.pick.picked.has(p.id)}
                onTick={m.pick.toggle}
                ess={m.E.mark(p.id)}
                noDn={!m.D.outs}
              />
            )}
          />
        </div>
      </div>
    </div>
  );
}
