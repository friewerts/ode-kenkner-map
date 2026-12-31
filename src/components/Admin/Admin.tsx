import { useState } from 'react';
import './admin.css';
import Editor from './Editor';
import Login from './Login';

const TOKEN_KEY = 'kenkner-token';

/** Lets the owner of the repository edit the addresses, see README. */
const Admin: React.FC = () => {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [notice, setNotice] = useState('');

  const logIn = (newToken: string) => {
    localStorage.setItem(TOKEN_KEY, newToken);
    setToken(newToken);
  };

  const logOut = (reason = '') => {
    localStorage.removeItem(TOKEN_KEY);
    setNotice(reason);
    setToken(null);
  };

  return token ? <Editor token={token} onLogOut={logOut} /> : <Login notice={notice} onLogIn={logIn} />;
};

export default Admin;
