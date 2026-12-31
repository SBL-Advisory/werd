import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** Counts how many times the app came back from the background. */
export function useAppReturns(): number {
  const [returns, setReturns] = useState(0);
  useEffect(() => {
    let away = false;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') away = true;
      if (state !== 'active' || !away) return;
      away = false;
      setReturns((n) => n + 1);
    });
    return () => subscription.remove();
  }, []);
  return returns;
}
