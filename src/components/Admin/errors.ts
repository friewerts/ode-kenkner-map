import { GitHubError } from './github';

export function errorMessage(error: unknown) {
  if (!(error instanceof GitHubError)) return `Unerwarteter Fehler: ${error}`;

  switch (error.status) {
    case 0:
      return 'Keine Verbindung zu GitHub. Versuch es gleich noch einmal.';
    case 401:
      return 'Der Schlüssel ist ungültig oder abgelaufen.';
    case 403:
    case 404:
      return 'Der Schlüssel darf die Adressen nicht ändern. Ist bei „Repository access“ das Repository ode-kenkner-map ausgewählt?';
    case 409:
      return 'Die Liste wurde gerade an anderer Stelle geändert. Tippe noch einmal auf „Veröffentlichen“.';
    default:
      return `GitHub meldet einen Fehler (${error.status}). Versuch es gleich noch einmal.`;
  }
}
