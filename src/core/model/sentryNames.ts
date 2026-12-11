// Settings rev 10 (Dimitris 11/12): the sentries are «Σκοπός 1ος / 2ος» with codes Σ1α…, not «Σκοπός 3ης / 4ης σκοπιάς».
//
// Purpose: `renameSentries` (the saved sentry posts get the words of `sentryWords`, numbered 1, 2… in the order of the
//   service) and `upgradeSentries` (the store step, `main/shared/db/revSteps.ts`).
// Does NOT: change a post key (sk3a…sk4b stay: the seats of every day are stored under them), a service of the user's
//   own (`custom`), or a name or code the user wrote himself (only the words the app gave are replaced).
// Owner layer: core/model (no fs, no Electron, no React).
// Why: the table «ΣΚΟΠΟΙ» of the form numbers them 1η, 2η; the old words came from the clerk's photo of 10/10.
// Covering test: test/sentries-1-2.test.ts.
import { blockGroups } from './blocks';
import { sentryWords } from './defaultBlocks';
import type { BlockDef } from './duty';
import type { Settings } from './settings';
import type { AppState } from './state';

/** The settings revision of this change. */
export const SENTRY_REV = 10;

// the words the app gave before rev 10: «Σκοπός 3ης σκοπιάς (α)», «3η α», «Σ3α»
const OLD_LABEL = /^Σκοπός \d+ης σκοπιάς( \([α-κ]\))?$/;
const OLD_SHORT = /^\d+η( [α-κ])?$/;
const OLD_CODE = /^Σ\d+[α-κ]?$/;

function renameBlock(b: BlockDef): BlockDef {
  if (b.kind !== 'sk' || b.custom) return b;
  const groups = blockGroups(b.posts);
  const per = Math.max(1, ...groups.map((g) => g.length));
  const words = new Map(groups.flatMap((g, i) => g.map((p, m) => [p.k, sentryWords(i + 1, m, per)] as const)));
  return {
    ...b,
    posts: b.posts.map((p) => {
      const w = words.get(p.k);
      if (!w) return p;
      return {
        ...p,
        ...(OLD_LABEL.test(p.label) ? { label: w.label } : {}),
        ...(OLD_SHORT.test(p.short) ? { short: w.short } : {}),
        ...(p.code && OLD_CODE.test(p.code) ? { code: w.code } : {}),
      };
    }),
  };
}

/** The settings with the sentry posts of every list (one list since rev 9, the older lists too) renamed. */
export function renameSentries(st: Settings): Settings {
  const fix = (list: BlockDef[] | undefined) => (list || []).map(renameBlock);
  return {
    ...st,
    blocks: fix(st.blocks),
    ...(st.blocksSpen ? { blocksSpen: fix(st.blocksSpen) } : {}),
    ...(st.phases ? { phases: st.phases.map((x) => ({ ...x, ...(x.blocks ? { blocks: fix(x.blocks) } : {}) })) } : {}),
  };
}

/**
 * The store step of rev 10: once, after rev 9; null when the settings are already at rev 10 or later.
 * It runs again after an undo that puts back older settings, like rev 9.
 */
export function upgradeSentries(s: AppState): AppState | null {
  if ((s.settings.rev || 0) >= SENTRY_REV) return null;
  return { ...s, settings: { ...renameSentries(s.settings), rev: SENTRY_REV } };
}
