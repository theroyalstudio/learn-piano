import { useEffect, useRef } from "react";

/**
 * Space and Shift+Space while practising: Space starts the exercise, or moves on to the next one once it's done;
 * Shift+Space plays it again. Only the screen that is showing an exercise listens, so there is one handler at a time.
 */
type Handler = (shift: boolean) => void;
const stack: { current: Handler }[] = [];

export function handleSpace(shift: boolean): boolean {
  const top = stack[stack.length - 1];
  if (!top) return false;
  top.current(shift);
  return true;
}

export function useSpace(handler: Handler, active = true): void {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!active) return;
    const entry = { current: (shift: boolean) => ref.current(shift) };
    stack.push(entry);
    return () => {
      const i = stack.indexOf(entry);
      if (i >= 0) stack.splice(i, 1);
    };
  }, [active]);
}
