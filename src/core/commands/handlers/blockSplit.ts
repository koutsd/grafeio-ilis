// Handler: «Ξεχωριστή σε αυτή τη φρουρά» of a service (Dimitris 13/12).
//
// Purpose: `handleSplitBlock`, the command `splitBlock`: the service gets its own settings in one form
//   (`BlockDef.ownIn`), a copy of the ones it has now, so that a later edit there leaves the other forms as they are.
// Does NOT: change any setting, seat or person (the user edits the copy with «Άλλαξε», `editBlock`); it does not make
//   the service common again (the undo does).
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/model.
// Why: with one list of services (rev 9) ΣΒΕΝ and ΣΠΕΝ could not have, e.g., 6 cooks in one and 5 in the other. The
//   service keeps its id and post keys, so its history, its fairness and its column in the check stay one.
// Covering test: test/split-services.test.ts.
import { blocksOf, isShared, ownPart, phaseName } from '../../model/settingsAccess';
import type { AppState } from '../../model/state';
import type { CommandOf, Result } from '../types';

/**
 * Handler of the command `splitBlock`.
 * @throws for settings before rev 9, an unknown or deleted service, the Λ/Υ-Δ/Υ, a service that exists only in this
 *   form, or one that already has its own settings here
 */
export function handleSplitBlock(s: AppState, c: CommandOf<'splitBlock'>): Result {
  if (!isShared(s.settings)) throw new Error('Οι υπηρεσίες είναι ήδη ξεχωριστές σε κάθε φρουρά');
  const b = s.settings.blocks.find((x) => x.id === c.id);
  if (!b || b.gone) throw new Error(b ? 'Η υπηρεσία έχει διαγραφεί' : 'Δεν βρέθηκε η υπηρεσία');
  if (b.kind === 'ly') throw new Error('Ο Λ/Υ και ο Δ/Υ είναι ίδιοι σε όλες τις φρουρές');
  if (b.onlyIn && b.onlyIn.length === 1 && b.onlyIn[0] === c.phase)
    throw new Error('Η υπηρεσία υπάρχει μόνο σε αυτή τη φρουρά');
  if (b.ownIn?.[c.phase]) throw new Error('Η υπηρεσία έχει ήδη δικές της ρυθμίσεις σε αυτή τη φρουρά');
  const seen = blocksOf(s.settings, c.phase).find((x) => x.id === c.id) || b;
  const blocks = s.settings.blocks.map((x) =>
    x.id === c.id ? { ...x, ownIn: { ...x.ownIn, [c.phase]: ownPart(seen) } } : x,
  );
  return {
    state: { ...s, settings: { ...s.settings, blocks } },
    text:
      'ΦΡΟΥΡΑ ' +
      phaseName(s.settings, c.phase) +
      ', ' +
      b.name +
      ': έχει πια δικές της ρυθμίσεις σε αυτή τη φρουρά (στις άλλες μένει όπως ήταν)',
    files: [],
  };
}
