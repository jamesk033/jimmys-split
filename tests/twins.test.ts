import { describe, expect, it } from "vitest";
import { dayKey, twinsOf, unifyTwins } from "@/lib/twins";

const ex = (...n: string[]) => n.map((name) => ({ name }));
describe("same-name days", () => {
  it("finds the other days with the same name", () => {
    const days = [{ id: "1", name: "Upper" }, { id: "2", name: "A Lower 1" }, { id: "3", name: " upper " }, { id: "4", name: "Upper 2" }];
    expect(twinsOf(days, "1").map((d) => d.id)).toEqual(["3"]);
    expect(twinsOf(days, "2")).toEqual([]);
    expect(dayKey("  B  Upper ")).toBe("b upper");
  });
  it("Edit as text: the edited copy wins, else the first", () => {
    const before = new Map([["upper", ["press", "row"]]]);
    const edited = unifyTwins([{ name: "Upper", exercises: ex("Press", "Row") }, { name: "Lower", exercises: ex("Squat") }, { name: "Upper", exercises: ex("Press", "Row", "Curl") }], before);
    expect(edited.filter((d) => d.name === "Upper").map((d) => d.exercises.length)).toEqual([3, 3]);
    expect(edited[1].exercises).toEqual(ex("Squat"));
    const fresh = unifyTwins([{ name: "Push", exercises: ex("Press") }, { name: "Push", exercises: ex("Dip") }], new Map());
    expect(fresh.map((d) => d.exercises[0].name)).toEqual(["Press", "Press"]);
  });
});
