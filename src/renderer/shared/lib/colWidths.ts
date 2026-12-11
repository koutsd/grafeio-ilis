// Column widths a user set by hand on a table («ρυθμίσιμο μέγεθος στηλών», Dimitris 11/12): pure helpers on a CSS grid.
// Purpose: `gridTokens` (the columns of a `grid-template-columns` text), `withWidths` (the text with the user's widths),
//   `minWith` (the minimum width of the table with them), `stickyLefts` (the left edges of the first columns, for the
//   columns that stay in place in a sideways scroll), `clampW`.
// Does NOT: draw, measure or store anything (`shared/ui/ColResizer.tsx` does; the widths live in `grafeio.prefs` `colW`).
// Owner layer: renderer/shared/lib (pure). Why: four tables (Οπλισμός, Στρατιώτες, Στελέχη, Οχήματα) share one rule.
// Covering test: test/col-widths.test.ts.
import type { CSSProperties } from 'react';

/** The narrowest a column may get by hand, in px (about 3 letters). */
export const MIN_COL = 28;
/** The widest a column may get by hand, in px. */
export const MAX_COL = 900;

/** A width the user dragged to, kept between `MIN_COL` and `MAX_COL` and rounded to a whole px. */
export const clampW = (w: number) => Math.round(Math.min(MAX_COL, Math.max(MIN_COL, w)));

/**
 * The columns of a `grid-template-columns` text, split on the spaces outside brackets.
 * @example gridTokens('26px minmax(120px,1fr) 40px') → ['26px', 'minmax(120px,1fr)', '40px']
 */
export function gridTokens(grid: string): string[] {
  const out: string[] = [];
  let cur = '';
  let depth = 0;
  for (const ch of grid.trim()) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (/\s/.test(ch) && depth === 0) {
      if (cur) out.push(cur);
      cur = '';
    } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

/** The px a column takes at least: «40px» → 40, «minmax(120px,1fr)» → 120, anything else → 0. */
export function tokenPx(t: string): number {
  const m = /^(\d+(?:\.\d+)?)px$/.exec(t) || /^minmax\(\s*(\d+(?:\.\d+)?)px\s*,/.exec(t);
  return m ? Number(m[1]) : 0;
}

/** A column's key: the given one, or its place («0», «1»…). */
const keyAt = (keys: readonly string[] | undefined, i: number) => keys?.[i] ?? String(i);

/**
 * The grid with the user's widths: a column with a width becomes exactly that many px; the others stay as they were
 * (a «1fr» column takes what is left).
 * @param keys - one key per column (same order as the grid); missing = the place of the column
 * @param widths - px by column key; a key of a column the table no longer has is ignored
 */
export function withWidths(
  grid: string,
  keys: readonly string[] | undefined,
  widths: Record<string, number> | undefined,
): string {
  if (!widths || !Object.keys(widths).length) return grid;
  return gridTokens(grid)
    .map((t, i) => {
      const w = widths[keyAt(keys, i)];
      return w ? clampW(w) + 'px' : t;
    })
    .join(' ');
}

/** The minimum width of the table with the user's widths: the old minimum plus what each set column gained or lost. */
export function minWith(
  grid: string,
  min: number,
  keys: readonly string[] | undefined,
  widths: Record<string, number> | undefined,
): number {
  if (!widths) return min;
  return gridTokens(grid).reduce((m, t, i) => {
    const w = widths[keyAt(keys, i)];
    return w ? m + clampW(w) - tokenPx(t) : m;
  }, min);
}

/**
 * The left edge in px of each of the first `n` columns of the grid (the first is 0): the place where a column that
 * stays in place in a sideways scroll sticks. Only fixed px columns before it count.
 */
export function stickyLefts(grid: string, n: number): number[] {
  const px = gridTokens(grid).slice(0, n).map(tokenPx);
  return px.map((_w, i) => px.slice(0, i).reduce((sum, w) => sum + w, 0));
}

/** The grid of a table's head and rows: they read it from `--cols` on the table, so a drag redraws no row. */
export const COLS = 'var(--cols)';

/**
 * The style of the table box: `--cols` = its grid, and `--sticky-2`… `--sticky-N` = the left edges of the columns
 * that stay in place in a sideways scroll (legacy.css reads them, with the old values as fallback).
 * @param sticky - how many first columns stay in place (0 = none)
 */
export function colsStyle(grid: string, sticky = 0): CSSProperties {
  const lefts = stickyLefts(grid, sticky).slice(1);
  return Object.fromEntries([
    ['--cols', grid],
    ...lefts.map((x, i) => [`--sticky-${i + 2}`, `${x}px`]),
  ]) as CSSProperties;
}
