const DELAY = 30_000;

/**
 * Tells the administration through ntfy that entries are waiting. Entries that arrive
 * shortly after each other are announced together. Without names, because the
 * message passes through a server of somebody else.
 */
export function createNotifier(url: string | undefined, countPending: () => number, delay = DELAY) {
  let timer: NodeJS.Timeout | undefined;

  const send = async () => {
    timer = undefined;
    const count = countPending();
    if (!url || !count) return;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { Title: 'Kenkner-Karte', Tags: 'house', Click: 'https://kenknen.oldsum.de/verwalten' },
        body: count === 1 ? 'Ein Haus wartet auf Freigabe.' : `${count} Häuser warten auf Freigabe.`,
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
    } catch (error) {
      console.error('Notification failed:', error);
    }
  };

  return () => {
    timer ??= setTimeout(send, delay);
  };
}
