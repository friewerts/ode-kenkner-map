import { useState } from 'react';
import { signIn } from '../../api';

const Login: React.FC<{ onSignedIn: () => void }> = ({ onSignedIn }) => {
  const [error, setError] = useState('');
  const [isChecking, setIsChecking] = useState(false);

  const submit = async (form: FormData) => {
    setIsChecking(true);
    try {
      await signIn(String(form.get('password')).trim());
      onSignedIn();
    } catch (error) {
      setError((error as Error).message);
      setIsChecking(false);
    }
  };

  return (
    <main className="login">
      <h1>Adressen verwalten</h1>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit(new FormData(event.currentTarget));
        }}
      >
        {/* Password managers want a name for the account. */}
        <input type="text" name="username" autoComplete="username" value="Kenkner-Karte" readOnly hidden />
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          placeholder="Passwort"
          aria-label="Passwort"
          required
        />
        <button type="submit" className="button-primary" disabled={isChecking}>
          Anmelden
        </button>
      </form>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </main>
  );
};

export default Login;
