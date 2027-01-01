// PR 3.3, Q11 (P-071, Michael 15/12): the heading of the duty paper lists is «ΑΠΟ», without the accent.
import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';

describe('froura templates', () => {
  it.each(['froura.xlsx', 'froura-spen.xlsx'])('%s has the heading ΑΠΟ and never ΑΠΌ', async (name) => {
    const zip = await JSZip.loadAsync(fs.readFileSync(path.join(__dirname, '..', 'templates', name)));
    // the texts are in the sheet (as numeric entities) or, after a save in Excel, in the shared strings
    const parts = ['xl/worksheets/sheet1.xml', 'xl/sharedStrings.xml'].flatMap((p) => zip.file(p) ?? []);
    const raw = (await Promise.all(parts.map((p) => p.async('string')))).join('');
    const xml = raw.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
    expect(xml).toContain('>ΑΠΟ<');
    expect(xml).not.toContain('ΑΠΌ');
  });
});
