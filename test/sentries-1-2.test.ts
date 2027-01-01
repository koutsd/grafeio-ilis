// Settings rev 10 (Dimitris 11/12): the sentries are «Σκοπός 1ος / 2ος» with codes Σ1α…Σ2β; the keys sk3a…sk4b stay.
import { describe, it, expect } from 'vitest';
import { DEFAULT_SETTINGS, type AppState, type BlockDef, type Settings } from '../src/shared/domain';
import { readDuty } from '../src/shared/codes';
import { renameSentries, upgradeSentries, SENTRY_REV } from '../src/core/model/sentryNames';
import { fakeState } from './fixtures';

const sentries = (st: Settings) => st.blocks.find((b) => b.kind === 'sk' && !b.custom)!;
const words = (b: BlockDef) => b.posts.map((p) => [p.k, p.label, p.short, p.code]);

/** The sentry service as the app gave it before rev 10. */
const oldSk = (b: BlockDef): BlockDef => ({
  ...b,
  posts: b.posts.map((p) => {
    const no = p.k[2];
    const gr = p.k[3] === 'a' ? 'α' : 'β';
    return { ...p, label: 'Σκοπός ' + no + 'ης σκοπιάς (' + gr + ')', short: no + 'η ' + gr, code: 'Σ' + no + gr };
  }),
});
const oldSettings = (edit: (b: BlockDef) => BlockDef = (b) => b): Settings => ({
  ...DEFAULT_SETTINGS,
  rev: 9,
  blocks: DEFAULT_SETTINGS.blocks.map((b) => (b.kind === 'sk' && !b.custom ? edit(oldSk(b)) : b)),
});

describe('sentries 1ος / 2ος (rev 10)', () => {
  it('the defaults: Σκοπός 1ος (α)…2ος (β), codes Σ1α…Σ2β, the old keys', () => {
    expect(DEFAULT_SETTINGS.rev).toBe(SENTRY_REV);
    expect(words(sentries(DEFAULT_SETTINGS))).toEqual([
      ['sk3a', 'Σκοπός 1ος (α)', '1ος α', 'Σ1α'],
      ['sk3b', 'Σκοπός 1ος (β)', '1ος β', 'Σ1β'],
      ['sk4a', 'Σκοπός 2ος (α)', '2ος α', 'Σ2α'],
      ['sk4b', 'Σκοπός 2ος (β)', '2ος β', 'Σ2β'],
    ]);
  });
  it('the upgrade renames the words the app gave and keeps keys, seats and the words the user wrote', () => {
    const st = oldSettings((b) => ({
      ...b,
      posts: b.posts.map((p) => (p.k === 'sk4b' ? { ...p, label: 'Πύλη Β', code: 'ΠΒ' } : p)),
    }));
    const s: AppState = { ...fakeState(10), settings: st, guards: { '2026-10-12': { sk3a: 1, sk4b: 2 } } };
    const up = upgradeSentries(s)!;
    expect(up.settings.rev).toBe(SENTRY_REV);
    expect(up.guards).toBe(s.guards);
    expect(words(sentries(up.settings))).toEqual([
      ['sk3a', 'Σκοπός 1ος (α)', '1ος α', 'Σ1α'],
      ['sk3b', 'Σκοπός 1ος (β)', '1ος β', 'Σ1β'],
      ['sk4a', 'Σκοπός 2ος (α)', '2ος α', 'Σ2α'],
      ['sk4b', 'Πύλη Β', '2ος β', 'ΠΒ'],
    ]);
    // once: settings at rev 10 are left alone
    expect(upgradeSentries(up)).toBeNull();
  });
  it('a service of the user is never renamed', () => {
    const st = oldSettings((b) => ({ ...b, custom: true }));
    expect(words(renameSentries(st).blocks.find((b) => b.kind === 'sk')!)).toEqual(
      words(st.blocks.find((b) => b.kind === 'sk')!),
    );
  });
  it('an old code Σ3α in a duty Excel still reads as the 1st sentry', () => {
    expect(readDuty('Σ3α', DEFAULT_SETTINGS)).toMatchObject({ k: 'sk3a' });
    expect(readDuty('Σ4β', DEFAULT_SETTINGS)).toMatchObject({ k: 'sk4b' });
    expect(readDuty('Σ1α', DEFAULT_SETTINGS)).toMatchObject({ k: 'sk3a' });
    expect(readDuty('Σ2β', DEFAULT_SETTINGS)).toMatchObject({ k: 'sk4b' });
  });
});
