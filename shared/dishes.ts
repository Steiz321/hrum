import raw from "../web/public/dishes.json";
import { CATEGORIES, DISH_ID_RE, type Dish } from "./types";

/** Перевіряє список страв. Повертає список помилок (порожній = валідно). */
export function validateDishes(input: unknown): string[] {
  const errors: string[] = [];
  if (!Array.isArray(input)) return ["dishes.json має бути масивом"];
  const ids = new Set<string>();
  const closedGroups = new Set<string>();
  let prevGroup: string | undefined;

  input.forEach((d: unknown, i) => {
    const at = `dishes[${i}]`;
    if (typeof d !== "object" || d === null) {
      errors.push(`${at}: не об'єкт`);
      return;
    }
    const dish = d as Record<string, unknown>;
    if (typeof dish.id !== "string" || !DISH_ID_RE.test(dish.id))
      errors.push(`${at}: невалідний id`);
    else if (ids.has(dish.id)) errors.push(`${at}: дублікат id "${dish.id}"`);
    else ids.add(dish.id);
    if (typeof dish.name !== "string" || dish.name.trim() === "")
      errors.push(`${at}: порожня назва`);
    if (!(CATEGORIES as readonly unknown[]).includes(dish.category))
      errors.push(`${at}: невідома категорія`);
    for (const key of ["desc", "img", "group"] as const) {
      if (dish[key] !== undefined && typeof dish[key] !== "string")
        errors.push(`${at}: ${key} має бути рядком`);
    }
    if (typeof dish.img === "string" && !/^\/img\/[a-z0-9-]+\.webp$/.test(dish.img))
      errors.push(`${at}: img має бути /img/<id>.webp`);

    const group = typeof dish.group === "string" ? dish.group : undefined;
    if (group !== prevGroup) {
      if (prevGroup !== undefined) closedGroups.add(prevGroup);
      if (group !== undefined && closedGroups.has(group))
        errors.push(`${at}: група "${group}" не йде підряд`);
    }
    prevGroup = group;
  });
  return errors;
}

export const DISHES: readonly Dish[] = raw as Dish[];
export const DISH_IDS: ReadonlySet<string> = new Set(DISHES.map((d) => d.id));
