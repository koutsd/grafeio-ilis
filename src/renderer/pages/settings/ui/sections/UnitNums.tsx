// The «Επιλαρχία» and «Ίλη» numbers (or «Τάγμα» and «Λόχος»): two fields that rewrite the header, the title unit and
// the ΗΚΑΙ head together.
// Purpose: `UnitNumsField`, used by «Νέα ΕΣΣΟ» (step 1) and «Μονάδα και έντυπα».
// Does NOT: save anything (the caller owns the value) or hold the rules (core/model/unitNums.ts).
// Owner layer: renderer/pages/settings.
// @decision Michael 11/12: «Νέα ΕΣΣΟ» asks the Επιλαρχία and the Ίλη; they change the forms and the app.
// Covering test: test/unit-nums.test.ts.
import { type ChangeEvent, useState } from 'react';
import { type UnitTexts, unitNumsOf, withGroupNum, withSubNum } from '../../../../../core/model/unitNums';
import { reportOf, type UnitKind } from '../../../../../shared/unit';
import { tipProps, type TipId } from '../../../../shared/lib/fieldTips';

/** Props of `UnitNumsField`: the texts the numbers live in, the unit kind and the change of all texts at once. */
export interface UnitNumsFieldProps<T extends UnitTexts> {
  value: T;
  kind: UnitKind;
  onChange: (next: T) => void;
  idPrefix: string;
  /** false when the function ΗΚΑΙ is closed: the help does not name it. */
  hkai?: boolean;
}

/** The labels of the two fields for each unit kind. */
const LABELS: Record<UnitKind, [string, string]> = {
  ili: ['Επιλαρχία (αριθμός)', 'Ίλη (αριθμός)'],
  lochos: ['Τάγμα (αριθμός)', 'Λόχος (αριθμός)'],
  pyr: ['Μοίρα (αριθμός)', 'Πυροβολαρχία (αριθμός)'],
};

/** One number field: keeps what the user types (also an empty box) and sends only whole numbers from 1. */
function NumField(props: { id: string; label: string; tip: TipId; num: number | null; onNum: (n: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  const shown = typed ?? (props.num == null ? '' : String(props.num));
  return (
    <div className="field">
      <label className="field__label" htmlFor={props.id} {...tipProps(props.tip)}>
        {props.label}
      </label>
      <input
        id={props.id}
        className="ui-input"
        inputMode="numeric"
        value={shown}
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          const t = e.target.value.replace(/\D/g, '').slice(0, 3);
          setTyped(t);
          if (Number(t) >= 1) props.onNum(Number(t));
        }}
        onBlur={() => setTyped(null)}
      />
    </div>
  );
}

/** «Επιλαρχία» + «Ίλη», «Τάγμα» + «Λόχος» or «Μοίρα» + «Πυροβολαρχία»; a new number goes into every text at once. */
export function UnitNumsField<T extends UnitTexts>(props: UnitNumsFieldProps<T>) {
  const { value, kind, onChange, idPrefix, hkai = true } = props;
  const nums = unitNumsOf(value);
  const [group, sub] = LABELS[kind];
  return (
    <>
      <div className="field-row">
        <NumField
          id={idPrefix + '-grp'}
          label={group}
          tip="unit.group"
          num={nums.group}
          onNum={(n) => onChange(withGroupNum(value, n, kind))}
        />
        <NumField
          id={idPrefix + '-sub'}
          label={sub}
          tip="unit.sub"
          num={nums.sub}
          onNum={(n) => onChange(withSubNum(value, n, kind))}
        />
      </div>
      <span className="field__help">
        {hkai
          ? `Ο αριθμός αλλάζει μόνος του την κεφαλίδα, τη μονάδα στον τίτλο και την κεφαλίδα της ${reportOf({ unitKind: kind })}.`
          : 'Ο αριθμός αλλάζει μόνος του την κεφαλίδα και τη μονάδα στον τίτλο.'}{' '}
        Τις διορθώνεις και με το χέρι από κάτω.
      </span>
    </>
  );
}
