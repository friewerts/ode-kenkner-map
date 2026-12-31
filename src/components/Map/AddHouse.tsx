import { useState } from 'react';
import { MAX_NAME_LENGTH } from '../../../shared/map';
import { ApiError } from '../../api';

interface AddHouseProps {
  hasPosition: boolean;
  onSubmit: (name: string) => Promise<void>;
  onClose: () => void;
}

/** The form for "Bei uns kann man kenknern", at the bottom of the map. */
const AddHouse: React.FC<AddHouseProps> = ({ hasPosition, onSubmit, onClose }) => {
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');

  const submit = async (form: FormData) => {
    setIsSending(true);
    setError('');
    try {
      await onSubmit(String(form.get('name')).trim());
    } catch (error) {
      setError(error instanceof ApiError ? error.message : `Unerwarteter Fehler: ${error}`);
      setIsSending(false);
    }
  };

  return (
    <form
      className="card"
      onSubmit={(event) => {
        event.preventDefault();
        submit(new FormData(event.currentTarget));
      }}
    >
      {hasPosition ? (
        <>
          <label>
            Wer wohnt hier?
            <input
              name="name"
              placeholder="So steht es auf der Karte"
              maxLength={MAX_NAME_LENGTH}
              pattern=".*\S.*"
              autoComplete="off"
              enterKeyHint="send"
              required
            />
          </label>
          <p className="hint">
            Falsches Haus? Tippe einfach auf das richtige. Nach der Freigabe ist der Eintrag für alle sichtbar.
          </p>
        </>
      ) : (
        <p>Tippe auf der Karte auf dein Haus.</p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="buttons">
        <button type="button" onClick={onClose}>
          Abbrechen
        </button>
        {hasPosition && (
          <button type="submit" className="button-primary" disabled={isSending}>
            {isSending ? 'Wird gesendet …' : 'Eintragen'}
          </button>
        )}
      </div>
    </form>
  );
};

export default AddHouse;
