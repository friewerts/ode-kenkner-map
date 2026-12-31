import { useEffect, useRef } from 'react';

interface AddressRowProps {
  name: string;
  state?: 'neu' | 'geändert' | 'gelöscht';
  isSelected: boolean;
  onSelect: () => void;
  onRename: (name: string) => void;
  onRemove: () => void;
  onRestore: () => void;
}

const AddressRow: React.FC<AddressRowProps> = ({
  name,
  state,
  isSelected,
  onSelect,
  onRename,
  onRemove,
  onRestore,
}) => {
  const row = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (isSelected) row.current?.scrollIntoView({ block: 'nearest' });
  }, [isSelected]);

  if (state === 'gelöscht') {
    return (
      <li>
        <s>{name}</s>
        <button type="button" onClick={onRestore}>
          Rückgängig
        </button>
      </li>
    );
  }

  return (
    <li ref={row} className={isSelected ? 'selected' : undefined}>
      <input
        value={name}
        onChange={(event) => onRename(event.target.value)}
        onFocus={onSelect}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return;
          event.preventDefault(); // Would publish right away.
          event.currentTarget.blur();
        }}
        enterKeyHint="done"
        autoFocus={!name}
        placeholder="Wer wohnt hier?"
        aria-label="Name"
        required
        pattern=".*\S.*"
      />
      {state && <small>{state}</small>}
      <button type="button" className="button-remove" onClick={onRemove} aria-label={`${name || 'Adresse'} löschen`}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 3h6l1 2h4v2H4V5h4l1-2zM6 9h12l-1 12H7L6 9zm4 2v8h1.5v-8H10zm2.5 0v8H14v-8h-1.5z" />
        </svg>
      </button>
    </li>
  );
};

export default AddressRow;
