import { describe, expect, it } from "vitest";
import raw from "../web/public/dishes.json";
import { validateDishes } from "./dishes";

describe("dishes.json", () => {
  it("валідний", () => {
    expect(validateDishes(raw)).toEqual([]);
  });

  it("ловить дублікати, поганий id, невідому категорію", () => {
    const errors = validateDishes([
      { id: "a", name: "A", category: "Салати" },
      { id: "a", name: "A2", category: "Салати" },
      { id: "Bad Id", name: "B", category: "Салати" },
      { id: "c", name: "C", category: "Десерти" },
    ]);
    expect(errors).toHaveLength(3);
  });

  it("ловить групу, що не йде підряд", () => {
    const errors = validateDishes([
      { id: "a", name: "A", category: "Гаряче", group: "potato" },
      { id: "b", name: "B", category: "Гаряче" },
      { id: "c", name: "C", category: "Гаряче", group: "potato" },
    ]);
    expect(errors.some((e) => e.includes("не йде підряд"))).toBe(true);
  });
});
