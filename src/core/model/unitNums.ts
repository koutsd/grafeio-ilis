// The numbers of the unit: «Επιλαρχία» / «Τάγμα» (the group) and «Ίλη» / «Λόχος» (the sub-unit), read from and written
// into the texts the settings already have.
//
// Purpose: `unitNumsOf` reads the two numbers from the header lines, the title unit and the ΗΚΑΙ head; `withGroupNum`
//   and `withSubNum` put a new number into every one of those texts at once, so «Νέα ΕΣΣΟ» and «Μονάδα και έντυπα»
//   change the header, the title («ΗΜΕΡΗΣΙΑΣ ΑΝΑΦΟΡΑΣ 4ης ΙΛΗΣ») and the ΗΚΑΙ head together.
// Does NOT: store anything new (the numbers live only inside the texts, so old installations read the same settings),
//   change the unit words (unit.ts `unitText` does), or render.
// Owner layer: core/model (pure).
// Why: a unit that moves to another squadron or group had to correct up to four free texts by hand; the ΗΚΑΙ head kept
//   «2Η ΕΠΧΙΑ» of the template when its own field was empty.
// @decision Michael 11/12: «Νέα ΕΣΣΟ» asks the Επιλαρχία and the Ίλη (or Τάγμα and Λόχος); they change the forms and
//   the app.
// Covering test: test/unit-nums.test.ts.
import type { UnitKind } from './settings';

/** The texts the numbers live in: 3 header lines, the title unit and the 2 lines of the ΗΚΑΙ head (empty = the form's). */
export interface UnitTexts {
  unit: [string, string, string];
  unitName: string;
  head: string[];
}

/** The two numbers; null = no text names it with a number. */
export interface UnitNums {
  group: number | null;
  sub: number | null;
}

const GROUP_WORDS = [
  'ΕΠΧΙΑ',
  'ΕΠΧΙΑΣ',
  'ΕΠΙΛΑΡΧΙΑ',
  'ΕΠΙΛΑΡΧΙΑΣ',
  'Επιλαρχία',
  'Επιλαρχίας',
  'ΤΑΓΜΑ',
  'ΤΑΓΜΑΤΟΣ',
  'Τάγμα',
  'Τάγματος',
  'ΜΟΙΡΑ',
  'ΜΟΙΡΑΣ',
  'Μοίρα',
  'Μοίρας',
];
const SUB_WORDS = [
  ...['ΙΛΗ', 'ΙΛΗΣ', 'Ίλη', 'Ίλης', 'ΛΟΧΟΣ', 'ΛΟΧΟΥ', 'Λόχος', 'Λόχου'],
  ...['ΠΥΡΟΒΟΛΑΡΧΙΑ', 'ΠΥΡΟΒΟΛΑΡΧΙΑΣ', 'Πυροβολαρχία', 'Πυροβολαρχίας'],
];

// A number with an ordinal ending, a space and one of the words: «2η ΕΠΧΙΑ», «4ης ΙΛΗΣ», «2Η ΕΠΧΙΑ», «4ος ΛΟΧΟΣ».
const numRe = (words: string[]) =>
  new RegExp(
    '(?<![\\p{L}\\d])(\\d+)(?=(?:ΟΣ|ΟΥ|ΗΣ|ος|ου|ης|Ο|Η|ο|η)\\s+(?:' +
      [...words].sort((a, b) => b.length - a.length).join('|') +
      ')(?!\\p{L}))',
    'gu',
  );
const GROUP_RE = numRe(GROUP_WORDS);
const SUB_RE = numRe(SUB_WORDS);

const firstNum = (re: RegExp, texts: string[]): number | null => {
  const hit = texts.map((t) => new RegExp(re.source, 'u').exec(t || '')).find(Boolean);
  return hit ? Number(hit[1]) : null;
};
const has = (re: RegExp, t: string) => new RegExp(re.source, 'u').test(t || '');
const putNum = (re: RegExp, t: string, n: number) => (t || '').replace(re, String(n));

/**
 * The numbers the texts hold now (the first text that names each one wins: header lines, then title, then ΗΚΑΙ head).
 * @returns `{ group, sub }`; null when no text has «<number><ending> <word>»
 */
export const unitNumsOf = (t: UnitTexts): UnitNums => ({
  group: firstNum(GROUP_RE, [...t.unit, ...t.head]),
  sub: firstNum(SUB_RE, [...t.unit, t.unitName]),
});

const GROUP_END: Record<UnitKind, string> = { ili: 'η ΕΠΧΙΑ', lochos: 'ο ΤΑΓΜΑ', pyr: 'η ΜΟΙΡΑ' };
const SUB_END: Record<UnitKind, string> = { ili: 'η ΙΛΗ', lochos: 'ος ΛΟΧΟΣ', pyr: 'η ΠΥΡΟΒΟΛΑΡΧΙΑ' };
const TITLE_END: Record<UnitKind, string> = { ili: 'ης ΙΛΗΣ', lochos: 'ου ΛΟΧΟΥ', pyr: 'ης ΠΥΡΟΒΟΛΑΡΧΙΑΣ' };

/** «2η ΕΠΧΙΑ» / «2ο ΤΑΓΜΑ» / «2η ΜΟΙΡΑ»: the text of a group number when no text has one yet. */
export const groupText = (n: number, kind: UnitKind) => n + GROUP_END[kind];
/** «4η ΙΛΗ» / «4ος ΛΟΧΟΣ» (header) and «4ης ΙΛΗΣ» / «4ου ΛΟΧΟΥ» (title). */
export const subText = (n: number, kind: UnitKind) => n + SUB_END[kind];
export const subTitle = (n: number, kind: UnitKind) => n + TITLE_END[kind];

/**
 * A new group number in every text that has one. When the header has none, line 2 gets «2η ΕΠΧΙΑ» (an empty line 2
 * only; a line 2 with other text stays and the number is not put). The ΗΚΑΙ head line 2 gets it too: an empty one
 * printed the form's «2Η ΕΠΧΙΑ», so it becomes «3η ΕΠΧΙΑ»; a line 2 of the user's own with no number stays (line 1
 * always stays).
 * @param n - a whole number from 1; anything else gives the texts back unchanged
 */
export function withGroupNum<T extends UnitTexts>(t: T, n: number, kind: UnitKind): T {
  if (!Number.isInteger(n) || n < 1) return t;
  const unit = t.unit.map((x) => putNum(GROUP_RE, x, n)) as T['unit'];
  if (!t.unit.some((x) => has(GROUP_RE, x)) && !unit[1].trim()) unit[1] = groupText(n, kind);
  const head = [t.head[0] || '', t.head[1] || ''];
  if (has(GROUP_RE, head[1])) head[1] = putNum(GROUP_RE, head[1], n);
  else if (!head[1].trim()) head[1] = groupText(n, kind);
  return { ...t, unit, head };
}

/**
 * A new sub-unit number in the header lines and in the title unit. When the header has none, an empty line 3 gets
 * «4η ΙΛΗ»; when the title has none, the title becomes «4ης ΙΛΗΣ» if it is empty.
 * @param n - a whole number from 1; anything else gives the texts back unchanged
 */
export function withSubNum<T extends UnitTexts>(t: T, n: number, kind: UnitKind): T {
  if (!Number.isInteger(n) || n < 1) return t;
  const unit = t.unit.map((x) => putNum(SUB_RE, x, n)) as T['unit'];
  if (!t.unit.some((x) => has(SUB_RE, x)) && !unit[2].trim()) unit[2] = subText(n, kind);
  const unitName = has(SUB_RE, t.unitName)
    ? putNum(SUB_RE, t.unitName, n)
    : t.unitName.trim()
      ? t.unitName
      : subTitle(n, kind);
  return { ...t, unit, unitName };
}
