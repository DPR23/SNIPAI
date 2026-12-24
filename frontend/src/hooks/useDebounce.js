import { useEffect, useState } from 'react';

// Returns the value once it has stopped changing, so typing a word sends one
// search and not one per letter.
export function useDebounce(value, delay = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}
