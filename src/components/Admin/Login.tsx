import { useState } from 'react';
import { errorMessage } from './errors';
import { NEW_TOKEN_URL, checkToken } from './github';

interface LoginProps {
  notice: string;
  onLogIn: (token: string) => void;
}

const Login: React.FC<LoginProps> = ({ notice, onLogIn }) => {
  const [message, setMessage] = useState(notice);
  const [isChecking, setIsChecking] = useState(false);

  const logIn = async (form: FormData) => {
    const token = String(form.get('token')).trim();
    setIsChecking(true);
    try {
      await checkToken(token);
      onLogIn(token);
    } catch (error) {
      setMessage(errorMessage(error));
      setIsChecking(false);
    }
  };

  return (
    <main className="login">
      <h1>Adressen verwalten</h1>
      <p>Damit nur du etwas ändern kannst, brauchst du einmalig einen Schlüssel von GitHub:</p>
      <ol>
        <li>
          <a href={NEW_TOKEN_URL} target="_blank" rel="noreferrer">
            Schlüssel bei GitHub anlegen
          </a>
          , das meiste ist schon ausgefüllt.
        </li>
        <li>
          Unter <b>Repository access</b> auf <b>Only select repositories</b> umstellen und{' '}
          <b>ode-kenkner-map</b> auswählen.
        </li>
        <li>
          Ganz unten auf <b>Generate token</b> tippen, den Schlüssel kopieren und hier einfügen.
        </li>
      </ol>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          logIn(new FormData(event.currentTarget));
        }}
      >
        {/* Lets password managers save the token, which makes it available on other devices. */}
        <input type="text" name="username" autoComplete="username" value="Kenkner-Karte" readOnly hidden />
        <input
          type="password"
          name="token"
          autoComplete="current-password"
          placeholder="github_pat_…"
          aria-label="Schlüssel"
          required
        />
        <button type="submit" className="button-primary" disabled={isChecking}>
          {isChecking ? 'Wird geprüft …' : 'Weiter'}
        </button>
      </form>
      {message && (
        <p role="alert" className="error">
          {message}
        </p>
      )}
      <p className="hint">
        Der Schlüssel bleibt auf diesem Gerät. Wer ihn hat, kann die Karte ändern, gib ihn also nicht weiter.
        Nach 90 Tagen läuft er ab, dann legst du einfach einen neuen an.
      </p>
    </main>
  );
};

export default Login;
