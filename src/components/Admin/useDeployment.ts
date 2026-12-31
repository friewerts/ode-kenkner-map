import { useEffect, useState } from 'react';
import type { Address } from '../../data';
import { isLive } from './github';

const CHECK_INTERVAL = 5_000;
const MAX_DURATION = 5 * 60_000;

type Deployment = 'live' | 'pending' | 'late';

/** Follows how a saved list gets published. Undefined until the first check. */
export function useDeployment(saved: Address[] | undefined) {
  const [result, setResult] = useState<{ list: Address[]; deployment: Deployment }>();

  useEffect(() => {
    if (!saved) return;

    const start = Date.now();
    let timer: number | undefined;
    let isCancelled = false;

    const check = async () => {
      const live = await isLive(saved).catch(() => false);
      if (isCancelled) return;

      const isLate = Date.now() - start > MAX_DURATION;
      setResult({ list: saved, deployment: live ? 'live' : isLate ? 'late' : 'pending' });
      if (!live) timer = window.setTimeout(check, CHECK_INTERVAL);
    };
    check();

    return () => {
      isCancelled = true;
      window.clearTimeout(timer);
    };
  }, [saved]);

  return result && result.list === saved ? result.deployment : undefined;
}
