// Calories and protein. Pure rules, no React.
import { markHabit, type State } from './logic.ts';

export type Food = { id: string; name: string; calories: number; protein: number };
/** Daily targets. Zero means that one isn't being aimed for. */
export type FoodGoals = { calories: number; protein: number };

/** Replaces a day's food. Having any ticks the food logging habit. */
export const setFood = (s: State, date: string, list: Food[]): State =>
  markHabit({ ...s, food: { ...s.food, [date]: list } }, date, 'food', list.length > 0);

const tidy = (n: number) => Math.round(n * 10) / 10;
export const totals = (list: Food[] = []) => ({
  items: list.length,
  calories: Math.round(list.reduce((n, f) => n + f.calories, 0)),
  protein: tidy(list.reduce((n, f) => n + f.protein, 0)),
});
/** Foods logged before, newest first, one of each name. */
export const recentFoods = (s: Pick<State, 'food'>, most = 8): Food[] => {
  const seen = new Set<string>(), out: Food[] = [];
  for (const d of Object.keys(s.food).sort().reverse())
    for (const f of [...s.food[d]].reverse()) {
      const k = f.name.trim().toLowerCase();
      if (!k || seen.has(k)) continue;
      seen.add(k); out.push(f);
      if (out.length === most) return out;
    }
  return out;
};
/**
 * A daily protein target for someone who lifts: 1.6 g per kg, to the nearest 5 g. That is inside the 1.4 to 2.0
 * that the International Society of Sports Nutrition gives (Jager et al. 2017, pubmed 28642676).
 */
export const proteinFor = (weightLb: number) => Math.round((weightLb / 2.2046) * 1.6 / 5) * 5;
