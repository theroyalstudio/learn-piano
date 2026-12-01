import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { InputSource, KeyRange } from "../core/types";
import { noteInfo, solfege } from "../music/notes";
import { BLACK_H, WHITE_H, displayRange, layoutKeys, velocityFromY } from "./keyboardLayout";

export type KeyMark = "target" | "correct" | "wrong" | "early" | "late";

interface Props {
  /** Lesson marks drawn on keys: a ring for the note to play, then its result. */
  marks?: ReadonlyMap<number, KeyMark>;
  held: ReadonlyMap<number, { velocity: number; source: InputSource }>;
  physical: KeyRange | null;
  letterNames: boolean;
  onPress: (midi: number, velocity: number) => void;
  onRelease: (midi: number) => void;
}

const HEIGHT = WHITE_H;

/** Keyboard width as a share of the window. You can drag its top edge to change it; it is remembered on this device. */
const SIZE_KEY = "learn-piano.keyboard-size.v1";
const DEFAULT_SIZE = 0.75;
const MIN_SIZE = 0.3;

function loadSize(): number {
  try {
    const v = Number(localStorage.getItem(SIZE_KEY));
    return v >= MIN_SIZE && v <= 1 ? v : DEFAULT_SIZE;
  } catch {
    return DEFAULT_SIZE;
  }
}

function saveSize(v: number) {
  try {
    localStorage.setItem(SIZE_KEY, String(v));
  } catch {
    /* not remembered in private windows */
  }
}

export function Keyboard({ marks, held, physical, letterNames, onPress, onRelease }: Props) {
  const { low, high } = displayRange(physical, held.keys());
  const { keys, width } = useMemo(() => layoutKeys(low, high), [low, high]);
  const scroller = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, number>());


  // Keep the physical keyboard (or Middle C) in view on narrow screens.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    const centre = physical ? (physical.low + physical.high) / 2 : 60;
    const k = keys.find((key) => key.midi >= Math.round(centre));
    if (!k) return;
    const scale = el.scrollWidth / width;
    el.scrollLeft = k.x * scale - el.clientWidth / 2;
  }, [physical?.low, physical?.high, keys, width]);

  const keyAt = (clientX: number, clientY: number): { midi: number; velocity: number } | null => {
    const el = document.elementFromPoint(clientX, clientY);
    const target = el instanceof Element ? el.closest("[data-midi]") : null;
    if (!target) return null;
    const midi = Number(target.getAttribute("data-midi"));
    const box = target.getBoundingClientRect();
    return { midi, velocity: velocityFromY((clientY - box.top) / box.height) };
  };

  const down = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const hit = keyAt(e.clientX, e.clientY);
    if (!hit) return;
    e.preventDefault();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, hit.midi);
    onPress(hit.midi, hit.velocity);
  };

  const move = (e: React.PointerEvent) => {
    const current = pointers.current.get(e.pointerId);
    if (current === undefined) return;
    const hit = keyAt(e.clientX, e.clientY);
    if (!hit || hit.midi === current) return;
    onRelease(current);
    pointers.current.set(e.pointerId, hit.midi);
    onPress(hit.midi, hit.velocity);
  };

  const up = (e: React.PointerEvent) => {
    const current = pointers.current.get(e.pointerId);
    if (current === undefined) return;
    pointers.current.delete(e.pointerId);
    onRelease(current);
  };

  useEffect(() => {
    const map = pointers.current;
    return () => {
      for (const midi of map.values()) onRelease(midi);
      map.clear();
    };
  }, [onRelease]);

  // Drag the top edge up to make the keyboard bigger, down to make it smaller.
  const [size, setSize] = useState(loadSize);
  const drag = useRef<{ y: number; h: number; w: number } | null>(null);
  const aspect = (width + 2) / (HEIGHT + 2);
  const clampSize = (v: number, w: number) => {
    // Never taller than half the window, so the music always keeps most of the screen.
    const tallest = (window.innerHeight * 0.5 * aspect) / w;
    return Math.min(1, tallest, Math.max(MIN_SIZE, v));
  };
  const gripDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const w = scroller.current?.clientWidth ?? window.innerWidth;
    drag.current = { y: e.clientY, h: (size * w) / aspect, w };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  const gripMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    setSize(clampSize(((d.h - (e.clientY - d.y)) * aspect) / d.w, d.w));
  };
  const gripUp = () => {
    if (!drag.current) return;
    drag.current = null;
    setSize((v) => {
      saveSize(v);
      return v;
    });
  };
  const gripKey = (e: React.KeyboardEvent) => {
    const step = e.key === "ArrowUp" ? 0.05 : e.key === "ArrowDown" ? -0.05 : 0;
    if (!step) return;
    e.preventDefault();
    const v = clampSize(size + step, scroller.current?.clientWidth ?? window.innerWidth);
    setSize(v);
    saveSize(v);
  };

  const outside = (midi: number) => physical !== null && (midi < physical.low || midi > physical.high);

  return (
    <>
    <div
      className="keys-grip"
      role="separator"
      aria-orientation="horizontal"
      aria-label="Keyboard size: drag up or down"
      aria-valuenow={Math.round(size * 100)}
      aria-valuemin={Math.round(MIN_SIZE * 100)}
      aria-valuemax={100}
      tabIndex={0}
      title="Drag to resize the keyboard"
      onPointerDown={gripDown}
      onPointerMove={gripMove}
      onPointerUp={gripUp}
      onPointerCancel={gripUp}
      onKeyDown={gripKey}
    >
      <span />
    </div>
    <div className="keyboard-scroll" ref={scroller}>
      <svg
        className="keyboard"
        viewBox={`-1 -1 ${width + 2} ${HEIGHT + 2}`}
        style={{ width: `${size * 100}%`, minWidth: `${Math.round(((high - low) / 12) * 7 * 20)}px` }}
        role="group"
        aria-label="Piano keyboard"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <defs>
          <pattern id="hatch-white" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="5" stroke="#e6e6e6" strokeWidth="1" />
          </pattern>
          <pattern id="hatch-black" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="5" stroke="#fff" strokeOpacity="0.3" strokeWidth="1" />
          </pattern>
        </defs>

        {keys.filter((k) => !k.black).map((k) => {
          const info = noteInfo(k.midi);
          const on = held.has(k.midi);
          const showLabel = info.letter === "C" || letterNames;
          return (
            <g key={k.midi} className={`key white${on ? " on" : ""}`}>
              <rect data-midi={k.midi} x={k.x} y={0} width={k.width} height={k.height} className="key-face" />
              {outside(k.midi) && !on && <rect x={k.x + 0.5} y={BLACK_H} width={k.width - 1} height={k.height - BLACK_H - 0.5} fill="url(#hatch-white)" pointerEvents="none" />}
              {marks?.has(k.midi) && <Mark kind={marks.get(k.midi)!} cx={k.x + k.width / 2} cy={k.height - 44} on={on} black={false} />}
              {showLabel && (
                <>
                  <text x={k.x + k.width / 2} y={k.height - 21} className={`key-label${info.letter === "C" ? " c" : ""}`} pointerEvents="none">
                    {info.letter === "C" ? info.name : info.letter}
                  </text>
                  <text x={k.x + k.width / 2} y={k.height - 9} className="key-solfege" pointerEvents="none">
                    {solfege(k.midi)}
                  </text>
                </>
              )}
            </g>
          );
        })}

        {keys.filter((k) => k.black).map((k) => {
          const on = held.has(k.midi);
          return (
            <g key={k.midi} className={`key black${on ? " on" : ""}`}>
              <rect data-midi={k.midi} x={k.x} y={0} width={k.width} height={k.height} className="key-face" />
              {outside(k.midi) && !on && <rect x={k.x} y={0} width={k.width} height={k.height} fill="url(#hatch-black)" pointerEvents="none" />}
              {marks?.has(k.midi) && <Mark kind={marks.get(k.midi)!} cx={k.x + k.width / 2} cy={k.height - 16} on={on} black />}
            </g>
          );
        })}

        <line x1={0} x2={width} y1={0} y2={0} className="keyboard-top" />

      </svg>
    </div>
    </>
  );
}

/**
 * Shape, not colour: a ring to play, a filled dot when right, a cross when wrong,
 * a tick on the left (early) or right (late) of the dot.
 */
function Mark({ kind, cx, cy, on, black }: { kind: KeyMark; cx: number; cy: number; on: boolean; black: boolean }) {
  const ink = black !== on ? "var(--paper)" : "var(--ink)";
  const r = 4.5;
  return (
    <g className={`mark mark-${kind}`} pointerEvents="none">
      {kind === "target" && <circle cx={cx} cy={cy} r={r} fill="none" stroke={ink} strokeWidth="1.4" />}
      {kind !== "target" && kind !== "wrong" && <circle cx={cx} cy={cy} r={r} fill={ink} />}
      {kind === "early" && <path d={`M${cx - 9} ${cy - 5}V${cy + 5}`} stroke={ink} strokeWidth="1.4" />}
      {kind === "late" && <path d={`M${cx + 9} ${cy - 5}V${cy + 5}`} stroke={ink} strokeWidth="1.4" />}
      {kind === "wrong" && <path d={`M${cx - 5} ${cy - 5}L${cx + 5} ${cy + 5}M${cx + 5} ${cy - 5}L${cx - 5} ${cy + 5}`} stroke={ink} strokeWidth="1.4" />}
    </g>
  );
}
