import { useEffect, useState } from 'react';
import { getStats, subscribeStats, type LiveStats } from './stats';

export function useLiveStats(): LiveStats {
  const [value, setValue] = useState<LiveStats>(() => getStats());

  useEffect(() => {
    setValue(getStats());
    return subscribeStats(() => setValue(getStats()));
  }, []);

  return value;
}
