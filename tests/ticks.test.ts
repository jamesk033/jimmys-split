import { describe, expect, it } from "vitest";
import { hasTick, kindLabel, kindTab, parseLabels, toggleTick } from "@/lib/types";

describe("checklists", () => {
  it("ticks match regardless of capitals", () => {
    expect(hasTick(["drink water"], "Drink Water")).toBe(true);
    expect(toggleTick(["drink water"], "Drink Water")).toEqual([]);
    expect(toggleTick([], "Drink Water")).toEqual(["Drink Water"]);
  });
  it("names: the user's own or the default", () => {
    const l = parseLabels({ pre: " Warm Up ", post: "", junk: "x" });
    expect(l).toEqual({ pre: "Warm Up" });
    expect(kindLabel(l, "pre")).toBe("Warm Up");
    expect(kindTab(l, "pre")).toBe("Warm Up");
    expect(kindLabel(l, "post")).toBe("Post-lift checklist");
    expect(kindTab(l, "refuel")).toBe("Refuel");
  });
});
