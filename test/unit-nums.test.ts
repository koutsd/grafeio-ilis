// The Επιλαρχία / Ίλη numbers of «Νέα ΕΣΣΟ» and «Μονάδα και έντυπα» (Michael 11/12): one number changes the header,
// the title unit and the ΗΚΑΙ head together; the ΕΣΣΟ start keeps the head of the wizard.
import { describe, expect, it } from 'vitest';
import { unitNumsOf, withGroupNum, withSubNum, type UnitTexts } from '../src/core/model/unitNums';
import { freshState } from '../src/core/esso/esso';
import { emptyState } from '../src/core/model/state';

const base = (): UnitTexts => ({
  unit: ['ΚΕΝ ΑΥΛΩΝΑ (ΚΕΤΘ)', '2η ΕΠΧΙΑ Ν/Σ', '4η ΙΛΗ'],
  unitName: '4ης ΙΛΗΣ',
  head: ['', ''],
});

describe('unitNumsOf', () => {
  it('reads the numbers of the default settings', () => {
    expect(unitNumsOf(base())).toEqual({ group: 2, sub: 4 });
  });
  it('reads a company and the upper-case ending of a form', () => {
    expect(unitNumsOf({ unit: ['ΚΕΝ', '5ο ΤΑΓΜΑ', '1ος ΛΟΧΟΣ'], unitName: '1ου ΛΟΧΟΥ', head: ['', ''] })).toEqual({
      group: 5,
      sub: 1,
    });
    expect(unitNumsOf({ unit: ['', '', ''], unitName: '', head: ['ΚΕΤΘ', '3Η ΕΠΧΙΑ'] })).toEqual({
      group: 3,
      sub: null,
    });
  });
  it('does not take a number that is not before the word', () => {
    expect(unitNumsOf({ unit: ['ΚΕΤΘ 12', 'ΕΠΧΙΑ', 'ΙΛΗ 4'], unitName: '', head: [] })).toEqual({
      group: null,
      sub: null,
    });
  });
});

describe('withGroupNum', () => {
  it('changes the header line, keeps «Ν/Σ» and sets the ΗΚΑΙ head line 2', () => {
    const t = withGroupNum(base(), 3, 'ili');
    expect(t.unit).toEqual(['ΚΕΝ ΑΥΛΩΝΑ (ΚΕΤΘ)', '3η ΕΠΧΙΑ Ν/Σ', '4η ΙΛΗ']);
    expect(t.head).toEqual(['', '3η ΕΠΧΙΑ']);
    expect(t.unitName).toBe('4ης ΙΛΗΣ');
  });
  it('changes the number of a head the user wrote and keeps line 1', () => {
    const t = withGroupNum({ ...base(), head: ['ΚΕΤΘ', '2Η ΕΠΧΙΑ'] }, 7, 'ili');
    expect(t.head).toEqual(['ΚΕΤΘ', '7Η ΕΠΧΙΑ']);
  });
  it('keeps a head line 2 of the user with no number', () => {
    expect(withGroupNum({ ...base(), head: ['', 'ΚΕΤΘ'] }, 3, 'ili').head).toEqual(['', 'ΚΕΤΘ']);
  });
  it('fills an empty line 2 in a company', () => {
    const t = withGroupNum({ unit: ['ΚΕΝ', '', ''], unitName: '', head: [] }, 5, 'lochos');
    expect(t.unit[1]).toBe('5ο ΤΑΓΜΑ');
    expect(t.head).toEqual(['', '5ο ΤΑΓΜΑ']);
  });
  it('gives the texts back for a number that is not whole or under 1', () => {
    const b = base();
    expect(withGroupNum(b, 0, 'ili')).toBe(b);
    expect(withGroupNum(b, 2.5, 'ili')).toBe(b);
  });
});

describe('withSubNum', () => {
  it('changes the header and the title together', () => {
    const t = withSubNum(base(), 5, 'ili');
    expect(t.unit[2]).toBe('5η ΙΛΗ');
    expect(t.unitName).toBe('5ης ΙΛΗΣ');
    expect(t.unit[1]).toBe('2η ΕΠΧΙΑ Ν/Σ');
  });
  it('fills an empty line 3 and title of a company', () => {
    const t = withSubNum({ unit: ['ΚΕΝ', '5ο ΤΑΓΜΑ', ''], unitName: '', head: [] }, 2, 'lochos');
    expect(t.unit[2]).toBe('2ος ΛΟΧΟΣ');
    expect(t.unitName).toBe('2ου ΛΟΧΟΥ');
  });
  it('keeps a title of the user with no number', () => {
    expect(withSubNum({ ...base(), unitName: 'ΤΗΣ ΜΟΝΑΔΑΣ' }, 5, 'ili').unitName).toBe('ΤΗΣ ΜΟΝΑΔΑΣ');
  });
});

describe('freshState with the ΗΚΑΙ head of the wizard', () => {
  const unit = {
    unitKind: 'ili' as const,
    unit: ['Α', '3η ΕΠΧΙΑ', '5η ΙΛΗ'] as [string, string, string],
    unitName: '5ης ΙΛΗΣ',
  };
  it('writes the head and keeps the other ΗΚΑΙ settings', () => {
    const s = emptyState();
    s.settings.hkai = { off: ['x'] } as never;
    const st = freshState(s, { s: 'Α', y: 2027 }, '2027-01-10', '', { ...unit, head: ['', '3η ΕΠΧΙΑ'] }).settings;
    expect(st.hkai?.head).toEqual(['', '3η ΕΠΧΙΑ']);
    expect((st.hkai as { off?: string[] }).off).toEqual(['x']);
    expect(st.unit[1]).toBe('3η ΕΠΧΙΑ');
    expect('head' in st).toBe(false);
  });
  it('removes an all-blank head and leaves the settings alone with no head (older screens)', () => {
    const s = emptyState();
    s.settings.hkai = { head: ['ΚΕΤΘ', '2Η ΕΠΧΙΑ'] };
    expect(freshState(s, { s: 'Α', y: 2027 }, '2027-01-10', '', { ...unit, head: ['', ' '] }).settings.hkai?.head).toBe(
      undefined,
    );
    expect(freshState(s, { s: 'Α', y: 2027 }, '2027-01-10', '', unit).settings.hkai?.head).toEqual([
      'ΚΕΤΘ',
      '2Η ΕΠΧΙΑ',
    ]);
  });
});
