// The settings revisions 7 to 10 that need more than the settings (rev 1 to 5 are core/model/migrate.ts).
//
// Purpose: `REV_STEPS`, the steps `Store.open` runs in order; each gives a new state to commit, or null.
// Does NOT: write the database (the store commits and flushes) or read the settings revisions of migrate.ts.
// Owner layer: main (architecture), `shared/db`. Why: rev 7 and 8 moved out of the oversize store.ts unchanged, so the
//   new rev 9 (one list of services, Michael 11/12) does not make it grow.
// Covering test: test/db.test.ts, test/shared-services.test.ts.
import type { AppState } from '../../../shared/domain';
import { capsPerService, ownKinds } from '../../../shared/rules';
import { isStatusKind, type ListKind } from '../../../shared/sources';
import { upgradeShared } from '../../../core/model/sharedServices';
import { upgradeSentries } from '../../../core/model/sentryNames';

// Once: every own service (for example Πύλη) gets its own service capacity, with what applied until now through
// its kind (rev 6, capsPerService), and then counts as its own (rev 7, ownKinds), so that nobody's numbers change
function rev7(s0: AppState): AppState | null {
  const rev = s0.settings.rev || 0;
  if (rev >= 7) return null;
  const caps = rev < 6 ? capsPerService(s0.settings, s0.caps) : null;
  const settings = { ...(ownKinds(s0.settings) || s0.settings), rev: 7 };
  return { ...s0, ...(caps ? { caps } : {}), settings };
}

// rev 8 (Michael, 30/10: «γιατί δεν σβήνονται από το excel τα ιατρικά, άδειες, ποινές»): the status sheets
// write only what applies from today on, so expired ones are removed from the Excel (they stay in the app)
function rev8(s0: AppState): AppState | null {
  if ((s0.settings.rev || 0) >= 8) return null;
  const src = s0.settings.sources || {};
  const sources = Object.fromEntries(
    Object.entries(src).map(([k, b]) => [k, b && isStatusKind(k as ListKind) ? { ...b, scope: 'active' as const } : b]),
  );
  return { ...s0, settings: { ...s0.settings, sources, rev: 8 } };
}

/**
 * The steps in order. rev 9 (Michael 11/12): one list of services for every form and the seats of the 2nd room-guard
 * table of ΣΒΕΝ as weapon guards (`upgradeShared`); it runs again after an undo that puts back older settings.
 * rev 10 (Dimitris 11/12): the sentries are «Σκοπός 1ος / 2ος», codes Σ1α… (`upgradeSentries`).
 */
export const REV_STEPS: ((s: AppState) => AppState | null)[] = [rev7, rev8, upgradeShared, upgradeSentries];
