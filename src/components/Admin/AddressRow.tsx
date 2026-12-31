import { useEffect, useRef } from 'react';
import { MAX_NAME_LENGTH } from '../../../shared/map';
import type { Entry } from '../../../shared/map';

interface AddressRowProps {
  entry: Entry;
  isSelected: boolean;
  onSelect: () => void;
  onChange: (values: Partial<Entry>) => void;
  onRemove: () => void;
}

const AddressRow: React.FC<AddressRowProps> = ({ entry, isSelected, onSelect, onChange, onRemove }) => {
  const { name, isApproved } = entry;
  const row = useRef<HTMLLIElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isSelected) row.current?.scrollIntoView({ block: 'nearest' });
  }, [isSelected]);

  const readName = () => input.current?.value.trim() || name;

  return (
    <li ref={row} className={isSelected ? 'selected' : undefined}>
      {isSelected ? (
        <input
          key={name}
          ref={input}
          defaultValue={name}
          onBlur={() => {
            if (readName() !== name) onChange({ name: readName() });
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur();
          }}
          enterKeyHint="done"
          autoFocus={!name}
          maxLength={MAX_NAME_LENGTH}
          placeholder="Wer wohnt hier?"
          aria-label="Name"
        />
      ) : (
        <button type="button" className="button-name" onClick={onSelect}>
          {name}
        </button>
      )}
      {!isApproved && (
        <button
          type="button"
          className="button-primary"
          // With all values, because the entry may have been changed since it was loaded.
          onClick={() => onChange({ ...entry, name: readName(), isApproved: true })}
          aria-label={`${name} freigeben`}
        >
          Freigeben
        </button>
      )}
      {isSelected && name && (
        <button type="button" className="button-remove" onClick={onRemove} aria-label={`${name} löschen`}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 3h6l1 2h4v2H4V5h4l1-2zM6 9h12l-1 12H7L6 9zm4 2v8h1.5v-8H10zm2.5 0v8H14v-8h-1.5z" />
          </svg>
        </button>
      )}
    </li>
  );
};

export default AddressRow;
