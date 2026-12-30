import { create } from 'zustand';

type Options = {
  /** Names the setting. Two steppers of one setting share what their taps have come to. */
  id: string;
  /** The saved value. */
  value: number;
  min: number;
  max: number;
  /** Goes on from `min` after `max`, and the other way round. */
  wrap?: boolean;
  /** Saves a new value and resolves to whether it was saved. Saying that it was not is up to this. */
  save(value: number): Promise<boolean>;
};

/**
 * What the taps on each setting have come to, for as long as it is being saved. Kept outside the
 * components, so a screen that is left and opened again meanwhile goes on from there.
 */
const useTargets = create<Record<string, number>>(() => ({}));

/**
 * A whole number changed by taps on minus and plus. Every tap counts and shows at once, however
 * long saving takes: what the taps have come to by the time a save is done is saved next. If a save
 * fails, the value shown goes back to the saved one.
 */
export function useSteppedValue({ id, value, min, max, wrap = false, save }: Options) {
  const ahead = useTargets((targets) => targets[id]);

  const saveAll = async () => {
    try {
      let saved = value;
      for (let next = target(id); next !== undefined && next !== saved; next = target(id)) {
        if (!(await save(next))) break;
        saved = next;
      }
    } finally {
      useTargets.setState(({ [id]: _, ...others }) => others, true);
    }
  };

  /** Moves the value by whole steps, within its limits or round them. Returns whether it moved. */
  const step = (by: number): boolean => {
    // Not `ahead`: another tap can come before the next render.
    const before = target(id);
    const from = before ?? value;
    const moved = Math.round(from) + by;
    const count = max - min + 1;
    const next = wrap
      ? min + ((((moved - min) % count) + count) % count)
      : Math.max(min, Math.min(max, moved));
    if (next === from) return false;
    useTargets.setState({ [id]: next });
    if (before === undefined) void saveAll();
    return true;
  };

  return { value: ahead ?? value, step };
}

const target = (id: string): number | undefined => useTargets.getState()[id];
