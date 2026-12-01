import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { InputSource, KeyRange } from "../core/types";
import { countWhiteKeys, noteInfo, solfege } from "../music/notes";
import { BLACK_H, WHITE_H, displayRange, layoutKeys, velocityFromY } from "./keyboardLayout";

export type KeyMark = "target" | "correct" | "wrong" | "early" | "late";

interface Props {
  /** Lesson marks drawn on keys: a ring for the note to play, then its result. */
  marks?: ReadonlyMap<number, KeyMark>;
  held: ReadonlyMap<number, { velocity: number; source: InputSource }>;
  physical: KeyRange | null;
  physicalLabel: string | null;
  letterNames: boolean;
  onPress: (midi: number, velocity: number) => void;
  onRelease: (midi: number) => void;
}

const BRACKET_Y = WHITE_H + 14;
const HEIGHT = WHITE_H + 34;
/** On-screen keyboard height in pixels, from 30% of the window, within these bounds. */
const MIN_H = 160;
const MAX_H = 280;
/** Narrower than this and keys get hard to hit; the keyboard scrolls sideways instead. */
const MIN_KEY_PX = 30;

export function Keyboard({ marks, held, physical, physicalLabel, letterNames, onPress, onRelease }: Props) {
  const { low, high } = displayRange(physical, held.keys());
  const scroller = useRef<HTMLDivElement>(null);

  // Fill the width at a comfortable height: the keys stretch sideways instead of the keyboard shrinking.
  const [box, setBox] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const measure = () => {
      const cs = getComputedStyle(el);
      const w = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      setBox({ w, h: Math.round(Math.min(MAX_H, Math.max(MIN_H, window.innerHeight * 0.26))) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);
  const whites = countWhiteKeys(low, high);
  const scale = (box.h || 220) / (HEIGHT + 2);
  const pxPerWhite = box.w ? Math.max(MIN_KEY_PX, box.w / whites) : MIN_KEY_PX;
  const whiteUnits = pxPerWhite / scale;
  const { keys, width } = useMemo(() => layoutKeys(low, high, whiteUnits), [low, high, whiteUnits]);
  const pointers = useRef(new Map<number, number>());

  const xOf = (midi: number) => keys.find((k) => k.midi === midi);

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

  const outside = (midi: number) => physical !== null && (midi < physical.low || midi > physical.high);
  const lowRect = physical ? xOf(physical.low) : undefined;
  const highRect = physical ? xOf(physical.high) : undefined;

  return (
    <div className="keyboard-scroll" ref={scroller}>
      <svg
        className="keyboard"
        viewBox={`-1 -1 ${width + 2} ${HEIGHT + 2}`}
        style={{ width: `${Math.round(pxPerWhite * whites)}px`, height: `${box.h || 220}px` }}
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

        {lowRect && highRect && (
          <g className="range-bracket" aria-hidden="true">
            <path d={`M${lowRect.x + 1} ${BRACKET_Y - 5}V${BRACKET_Y}H${highRect.x + highRect.width - 1}V${BRACKET_Y - 5}`} />
            <text x={(lowRect.x + highRect.x + highRect.width) / 2} y={BRACKET_Y + 14}>{physicalLabel}</text>
          </g>
        )}
      </svg>
    </div>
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
