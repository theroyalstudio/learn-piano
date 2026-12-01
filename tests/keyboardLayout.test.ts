import { describe, expect, it } from "vitest";
import { displayRange, layoutKeys, velocityFromY, WHITE_W } from "../src/ui/keyboardLayout";

describe("keyboard layout", () => {
  it("lays out one octave with 7 white and 5 black keys", () => {
    const { keys, width } = layoutKeys(60, 71);
    expect(keys.filter((k) => !k.black)).toHaveLength(7);
    expect(keys.filter((k) => k.black)).toHaveLength(5);
    expect(width).toBe(7 * WHITE_W);
    expect(layoutKeys(60, 71, 48).width).toBe(7 * 48);
  });

  it("places each black key over the gap after its white key", () => {
    const { keys } = layoutKeys(60, 64);
    const cs = keys.find((k) => k.midi === 61)!;
    expect(cs.x).toBeLessThan(WHITE_W);
    expect(cs.x + cs.width).toBeGreaterThan(WHITE_W);
  });

  it("shows C2–C7 by default and widens to whole octaves when needed", () => {
    expect(displayRange(null, [])).toEqual({ low: 48, high: 84 });
    expect(displayRange({ low: 36, high: 72 }, [])).toEqual({ low: 36, high: 72 });
    expect(displayRange({ low: 48, high: 84 }, [91])).toEqual({ low: 48, high: 96 });
    expect(displayRange(null, [43])).toEqual({ low: 36, high: 84 });
  });

  it("maps where the key is pressed to a velocity", () => {
    expect(velocityFromY(0)).toBe(40);
    expect(velocityFromY(1)).toBe(120);
    expect(velocityFromY(2)).toBe(120);
  });
});
