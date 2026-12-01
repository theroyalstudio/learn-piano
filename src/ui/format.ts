import type { KeyRange } from "../core/types";
import { nameWithMiddleC, noteName } from "../music/notes";
import { rangeSize } from "../core/range";

export function rangeLabel(range: KeyRange): string {
  return `${noteName(range.low)}–${noteName(range.high)}`;
}

export function synthRangeLabel(range: KeyRange, middleC: "C3" | "C4"): string {
  return `${nameWithMiddleC(range.low, middleC)}–${nameWithMiddleC(range.high, middleC)}`;
}

export function keysLabel(range: KeyRange): string {
  return `${rangeSize(range)} keys`;
}

export function seconds(ms: number): string {
  return (ms / 1000).toFixed(3);
}
