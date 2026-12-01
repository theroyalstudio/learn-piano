/**
 * Plays notes from the computer keyboard, laid out like a piano:
 *   W E   T Y U   O P
 *  A S D F G H J K L ;
 * A is C. Z and X move down and up an octave.
 */
const KEY_TO_SEMITONE: Record<string, number> = {
  KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8,
  KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12, KeyO: 13, KeyL: 14, KeyP: 15, Semicolon: 16,
};

export function semitoneForCode(code: string): number | null {
  return code in KEY_TO_SEMITONE ? KEY_TO_SEMITONE[code] : null;
}

export const OCTAVE_DOWN = "KeyZ";
export const OCTAVE_UP = "KeyX";

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}
