import { useCallback, useEffect, useRef, useState } from 'react';
import type { Entry } from '../../../shared/map';
import { ApiError, loadAllEntries, signOut } from '../../api';
import './admin.css';
import Editor from './Editor';
import Login from './Login';

/** Approving, adding and changing addresses. Everything takes effect right away. */
const Admin: React.FC = () => {
  const [entries, setEntries] = useState<Entry[]>();
  const [isSignedOut, setIsSignedOut] = useState(false);
  const [error, setError] = useState('');
  const queue = useRef(Promise.resolve());

  /** One request after the other, so that the last answer contains the latest list. */
  const run = useCallback((request: () => Promise<Entry[]>) => {
    queue.current = queue.current.then(async () => {
      try {
        setEntries(await request());
        setIsSignedOut(false);
        setError('');
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) setIsSignedOut(true);
        else setError(error instanceof ApiError ? error.message : `Unerwarteter Fehler: ${error}`);
      }
    });
  }, []);

  useEffect(() => {
    const update = () => {
      if (!document.hidden) run(loadAllEntries);
    };
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, [run]);

  if (isSignedOut) return <Login onSignedIn={() => run(loadAllEntries)} />;

  if (!entries) {
    return (
      <main className="login">
        <p role="status">{error || 'Wird geladen …'}</p>
        {error && (
          <button type="button" onClick={() => run(loadAllEntries)}>
            Noch einmal versuchen
          </button>
        )}
      </main>
    );
  }

  return (
    <Editor
      entries={entries}
      error={error}
      onRequest={run}
      onSignOut={() => signOut().then(() => setIsSignedOut(true), (error) => setError(error.message))}
    />
  );
};

export default Admin;
