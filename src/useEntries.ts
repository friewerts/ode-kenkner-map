import { useEffect, useState } from 'react';
import type { Address, Entry } from '../shared/map';
import { loadEntries, submitAddress } from './api';

const LIST_KEY = 'kenkner-entries';
const OWN_KEY = 'kenkner-own';
const RETRY_AFTER = 10_000;

const read = <T,>(key: string): T[] => JSON.parse(localStorage.getItem(key) ?? '[]');
const write = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value));

/** Shows the last known list until the server has answered, so the map also works offline. */
export function useEntries() {
  const [entries, setEntries] = useState(() => read<Entry>(LIST_KEY));
  const [isMissing, setIsMissing] = useState(false);

  useEffect(() => {
    let timer: number | undefined;

    const update = async () => {
      window.clearTimeout(timer);
      try {
        const list = await loadEntries(read<string>(OWN_KEY));
        write(LIST_KEY, list);
        // Entries that are not in the list were declined, approved ones are like any other.
        write(OWN_KEY, list.filter(({ isApproved }) => !isApproved).map(({ id }) => id));
        setEntries(list);
        setIsMissing(false);
      } catch {
        setIsMissing(!localStorage.getItem(LIST_KEY));
        timer = window.setTimeout(update, RETRY_AFTER);
      }
    };
    const updateIfVisible = () => {
      if (!document.hidden) update();
    };

    update();
    document.addEventListener('visibilitychange', updateIfVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', updateIfVisible);
    };
  }, []);

  /** Adds an address that others can see after its approval. */
  const submit = async (address: Address) => {
    await submitAddress(address);
    const list = [...read<Entry>(LIST_KEY), { ...address, isApproved: false }];
    write(OWN_KEY, [...read<string>(OWN_KEY), address.id]);
    write(LIST_KEY, list);
    setEntries(list);
  };

  return { entries, isMissing, submit };
}
