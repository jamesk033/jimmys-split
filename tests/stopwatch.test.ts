import { describe, expect, it } from "vitest";
import { clock, elapsed, pauseWatch, resetWatch, startWatch } from "@/lib/stopwatch";

describe("stopwatch", () => {
  it("starts, pauses, resumes and resets", () => {
    let w = startWatch(resetWatch(), 1000);
    expect(elapsed(w, 6000)).toBe(5000);
    w = pauseWatch(w, 6000);
    expect(elapsed(w, 99_000)).toBe(5000);
    w = startWatch(w, 10_000);
    expect(elapsed(w, 12_000)).toBe(7000);
    expect(resetWatch()).toEqual({ acc: 0, since: null });
  });
  it("shows m:ss and h:mm:ss", () => {
    expect(clock(75_000)).toBe("1:15");
    expect(clock(3_725_000)).toBe("1:02:05");
    expect(clock(0)).toBe("0:00");
  });
});
