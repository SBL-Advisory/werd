import { useCallback, useRef, useState } from 'react';

/**
 * Runs one async action at a time and reports progress and failure, so a
 * failed save never leaves a button spinning or an error unseen.
 */
export function useAsyncAction() {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const running = useRef(false);

  const run = useCallback(async (action: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setFailed(false);
    try {
      await action();
    } catch (error) {
      console.error('Action failed', error);
      setFailed(true);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);

  return { busy, failed, run };
}
