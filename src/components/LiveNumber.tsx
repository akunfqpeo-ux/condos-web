import { useEffect, useRef, useState } from 'react';
import { cn } from '../lib/cn';

interface LiveNumberProps {
  value: number;
  className?: string;
}

export function LiveNumber({ value, className }: LiveNumberProps) {
  const [tick, setTick] = useState(0);
  const previous = useRef(value);

  useEffect(() => {
    if (previous.current === value) return;
    previous.current = value;
    setTick((count) => count + 1);
  }, [value]);

  return (
    <span key={tick} className={cn('tabular anim-tick inline-block', className)}>
      {value}
    </span>
  );
}
