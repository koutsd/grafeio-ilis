// Column widths the user drags on the heading row of a table (Dimitris 11/12: Οπλισμός, Στρατιώτες, Στελέχη, Οχήματα).
// Purpose: `ColResizer` = a thin handle at the right edge of every heading (drag = new width, double click = as it was);
//   `useColWidths` = the grid of the table with the widths the user set, kept per PC in `grafeio.prefs` `colW`.
// Does NOT: know the columns of a table (the caller gives its grid and keys) or change an Excel/Word output.
// Owner layer: renderer/shared/ui. Why: four tables share the same handles and the same memory.
// Covering test: test/col-widths.test.ts (the pure rules in shared/lib/colWidths.ts and the hook's widths).
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as RPointerEvent,
} from 'react';
import { clampW, minWith, withWidths } from '../lib/colWidths';
import { usePrefs } from '../lib/prefs';
import type { MoreSection } from './MoreMenu';

type Widths = Record<string, number>;

/** What `ColResizer` calls: `i` = the place of the column in the heading row. */
export interface ColResizeActs {
  /** While dragging: the width in px the column has now. */
  onWidth(i: number, px: number): void;
  /** At the end of a drag: the width to keep. */
  onDone(i: number, px: number): void;
  /** Double click: the column goes back to the width the app gives it. */
  onReset(i: number): void;
}

/** The table's grid with the user's widths, and the actions of its handles. */
export interface ColWidths {
  /** `grid-template-columns` of the head and the rows. */
  grid: string;
  /** Minimum width in px of the table with these widths. */
  min: number;
  /** True when the user set a width on this table (then «Αρχικά πλάτη στηλών» has something to do). */
  changed: boolean;
  /** All columns of this table back to the widths the app gives them. */
  reset(): void;
  acts: ColResizeActs;
}

/**
 * The widths the user set on table `id` (kept per PC, `grafeio.prefs` `colW[id]`).
 * @param id - one id per table and per set of columns (a table that shows other columns gets another id or keys)
 * @param grid - the grid the app gives the table
 * @param min - its minimum width in px
 * @param keys - one key per column; missing = the place of the column (only for a table whose columns never change)
 */
export function useColWidths(id: string, grid: string, min: number, keys?: readonly string[]): ColWidths {
  const { prefs, set } = usePrefs();
  const saved = prefs.colW?.[id];
  const [live, setLive] = useState<Widths | null>(null);
  const widths = live ?? saved;
  const keyOf = (i: number) => keys?.[i] ?? String(i);
  const put = (w: Widths) => {
    const { [id]: _old, ...rest } = prefs.colW || {};
    set('colW', Object.keys(w).length ? { ...rest, [id]: w } : Object.keys(rest).length ? rest : undefined);
  };
  return {
    grid: withWidths(grid, keys, widths),
    min: minWith(grid, min, keys, widths),
    changed: !!saved && Object.keys(saved).length > 0,
    reset: () => put({}),
    acts: {
      onWidth: (i, px) => setLive((prev) => ({ ...(prev ?? saved), [keyOf(i)]: px })),
      onDone: (i, px) => {
        put({ ...saved, [keyOf(i)]: clampW(px) });
        setLive(null);
      },
      onReset: (i) => {
        const { [keyOf(i)]: _gone, ...rest } = saved || {};
        put(rest);
        setLive(null);
      },
    },
  };
}

/**
 * The section «Στήλες» of a screen's `MoreMenu`: «Αρχικά πλάτη στηλών» puts the columns of table `id` back to the
 * widths the app gives them (grey while the user set none).
 */
export function useColsReset(id: string): MoreSection {
  const { prefs, set } = usePrefs();
  const all = prefs.colW || {};
  const changed = !!all[id] && Object.keys(all[id]).length > 0;
  return {
    key: 'cols',
    title: 'Στήλες',
    rows: [
      {
        key: 'colsReset',
        label: 'Αρχικά πλάτη στηλών',
        disabled: !changed,
        why: 'Δεν άλλαξες πλάτος σε καμία στήλη. Σύρε τη γραμμή στη δεξιά άκρη μιας επικεφαλίδας.',
        tip: 'Οι στήλες του πίνακα παίρνουν ξανά το πλάτος που τους δίνει η εφαρμογή',
        onClick: () => {
          const { [id]: _gone, ...rest } = all;
          set('colW', Object.keys(rest).length ? rest : undefined);
        },
      },
    ],
  };
}

/** The right edges in px of the heading cells before the resizer (its siblings), measured on the page. */
const edgesOf = (box: HTMLElement | null): number[] =>
  box?.parentElement
    ? [...box.parentElement.children]
        .filter((c): c is HTMLElement => c !== box && c instanceof HTMLElement)
        .map((c) => c.offsetLeft + c.offsetWidth)
    : [];

/**
 * The handles: put it as the LAST child of the heading row (a grid), so it lies over the headings. It draws nothing on
 * the server or before the page is measured (the screen snapshots stay as they were).
 * @param grid - the grid now (the handles move when it changes)
 */
export function ColResizer({ acts, grid }: { acts: ColResizeActs; grid: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState<number[]>([]);
  const drag = useRef<{ i: number; x: number; w: number; px: number; raf: number } | null>(null);
  const [on, setOn] = useState(false);
  const measure = useCallback(() => setEdges(edgesOf(box.current)), []);
  useEffect(() => setOn(true), []);
  // the grid is a dependency on purpose: a new width moves the handles
  useEffect(() => {
    if (!on) return;
    measure();
    const head = box.current?.parentElement;
    if (!head || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(head);
    return () => ro.disconnect();
  }, [on, grid, measure]);
  const down = (i: number) => (e: RPointerEvent<HTMLSpanElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const left = i ? edges[i - 1] : 0;
    const w = edges[i] - left;
    drag.current = { i, x: e.clientX, w, px: w, raf: 0 };
  };
  const move = (e: RPointerEvent<HTMLSpanElement>) => {
    const d = drag.current;
    if (!d) return;
    d.px = clampW(d.w + e.clientX - d.x);
    // One redraw per frame: the Atom PCs cannot follow every pointer move.
    if (!d.raf)
      d.raf = requestAnimationFrame(() => {
        d.raf = 0;
        acts.onWidth(d.i, d.px);
      });
  };
  const up = () => {
    const d = drag.current;
    if (!d) return;
    if (d.raf) cancelAnimationFrame(d.raf);
    drag.current = null;
    if (d.px !== d.w) acts.onDone(d.i, d.px);
  };
  if (!on) return null;
  return (
    <div ref={box} className="colsz" aria-hidden="true">
      {edges.map((x, i) => (
        // biome-ignore lint/a11y/useKeyWithClickEvents: a mouse-only handle inside an aria-hidden layer; the keyboard has «Αρχικά πλάτη στηλών»
        // biome-ignore lint/a11y/noStaticElementInteractions: same: the layer is hidden from assistive tech, the click only stops the sort
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: a handle IS the place of its column
          key={i}
          className="colsz__h"
          style={{ '--colsz-x': `${x}px` } as CSSProperties}
          title="Σύρε για να αλλάξεις το πλάτος · διπλό κλικ: όπως ήταν"
          onPointerDown={down(i)}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => {
            e.stopPropagation();
            acts.onReset(i);
          }}
        />
      ))}
    </div>
  );
}
