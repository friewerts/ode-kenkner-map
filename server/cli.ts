import { generatePassword, hashPassword } from './auth.ts';
import { openStore } from './store.ts';

if (process.argv[2] !== 'password') {
  console.error('Usage: node server/cli.ts password');
  process.exit(1);
}

const password = generatePassword();
const store = openStore();
store.setPasswordHash(hashPassword(password));
store.close();
console.log(`Neues Passwort: ${password}\nEs wird nur hier angezeigt. Wer bisher angemeldet war, muss sich damit neu anmelden.`);
