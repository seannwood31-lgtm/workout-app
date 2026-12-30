// The questions a new person answers, and what each answer changes. Pure rules, no React.
import { addDays, endGoal, goalsOn, HABITS, JOURNAL, sameHabit, uid, type Goal, type State } from './logic.ts';
import { proteinFor } from './food.ts';
import { planMonth, usualDays } from './month.ts';
import { fromTemplate, levelsOf, styleOf, TEMPLATES, type Split } from './plan.ts';
import { logWeight } from './progress.ts';

/** Every answer can be missing, because almost every question can be skipped. */
export type About = {
  /** The question they are on. */
  at?: string;
  /** The day they finished. The questions show until this is set. */
  done?: string;
  /** Someone who already had an account going through it by choice. */
  again?: true;
  birth?: string;
  goal?: 'muscle' | 'fat' | 'discipline' | 'faith' | 'health' | 'all';
  /** A strength level to assume for muscles with no lifts yet: 0 Beginner, 2 Intermediate, 3 Advanced. */
  level?: number;
  goalWeight?: number;
  days?: number;
  place?: 'gym' | 'home' | 'none';
  improve?: string[];
  faith?: 'yes' | 'later' | 'no';
  scripture?: 'daily' | 'weekly' | 'sometimes' | 'never';
  strengthen?: string[];
  habits?: string[];
  blocker?: 'motivation' | 'time' | 'consistency' | 'accountability';
  remind?: 'morning' | 'afternoon' | 'evening';
};
export const inSetup = (s: State) => !!s.about && !s.about.done;

export const STEPS = ['name', 'birth', 'goal', 'level', 'body', 'days', 'place', 'improve', 'faith', 'scripture', 'strengthen', 'habits', 'blocker', 'remind', 'group', 'finish'] as const;
export type Step = (typeof STEPS)[number];
/** The questions this person gets. Reading Scripture is only asked of people who want faith in their day. */
export const stepsFor = (a: About, inGroup: boolean): Step[] =>
  STEPS.filter((x) => (x !== 'scripture' || a.faith === 'yes') && (x !== 'group' || !inGroup) && (x !== 'name' || !a.again));

export const MIN_AGE = 13;
export const ageOn = (birth: string, today: string) => {
  const [y, m, d] = birth.split('-').map(Number), [ty, tm, td] = today.split('-').map(Number);
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
};
/** A real date in the past, or null. */
export const birthOf = (month: string, day: string, year: string, today: string): string | null => {
  const [m, d, y] = [month, day, year].map((x) => (/^\d+$/.test(x.trim()) ? Number(x) : NaN)), at = new Date(Date.UTC(y, m - 1, d));
  if (!(y >= 1900) || at.getUTCFullYear() !== y || at.getUTCMonth() !== m - 1 || at.getUTCDate() !== d) return null;
  const key = at.toISOString().slice(0, 10);
  return key <= today ? key : null;
};

/** The habits that fit what they have said so far. They can change them on the habits question. */
export const suggestedHabits = (a: About): string[] => {
  const out = new Set(['exercise']), faith = a.faith === 'yes';
  if (faith) out.add('prayer');
  if (faith && (a.scripture === 'daily' || a.scripture === 'weekly' || a.strengthen?.includes('faith') || a.goal === 'faith' || a.goal === 'all')) out.add('scripture');
  if (a.goal !== 'faith') out.add('water');
  if (a.strengthen?.includes('gratitude') || a.improve?.includes('mind')) out.add('journal');
  return [...out];
};
const habitOf: Record<string, Omit<Goal, 'id' | 'from'>> = {
  scripture: HABITS[0], exercise: HABITS[1], water: HABITS[2], prayer: HABITS[3], food: HABITS[4], journal: JOURNAL,
};
export const habitsOn = (s: State, today: string) => Object.keys(habitOf).filter((k) => goalsOn(s, today).some((g) => sameHabit(habitOf[k], g)));
/** Turns these habits on and the other built-in ones off, from today. Goals the person made up stay. */
export const setHabits = (goals: Goal[], picks: string[], today: string): Goal[] =>
  Object.entries(habitOf).reduce((list, [k, h]) => {
    const now = list.filter((g) => (!g.until || g.until >= today) && sameHabit(h, g));
    if (picks.includes(k)) return now.length ? list : [...list, { ...h, id: h.workout ? 'workout' : uid(), from: today }];
    return now.reduce((l, g) => endGoal(l, g.id, today), list);
  }, goals);

/** Under this body mass index, a goal weight is below the healthy range for adults (CDC). */
export const lightest = (heightIn: number) => Math.ceil((18.5 * heightIn * heightIn) / 703);

/**
 * Daily calories: resting burn by the Mifflin-St Jeor formula (1990, pubmed 2305711), times how often they train,
 * then 500 less to lose or 250 more to gain. Only for adults, and never below 1,500 for men or 1,200 for women.
 */
export const caloriesFor = (s: State, today: string): number | null => {
  const p = s.profile, a = s.about;
  if (!p || p.sample || !a?.birth) return null;
  const age = ageOn(a.birth, today);
  if (age < 18) return null;
  const rest = 10 * (p.weightLb / 2.2046) + 6.25 * p.heightIn * 2.54 - 5 * age + (p.sex === 'male' ? 5 : -161);
  const days = a.days ?? 3, burn = rest * (days >= 6 ? 1.725 : days >= 4 ? 1.55 : 1.375);
  const aim = a.goalWeight ? Math.sign(a.goalWeight - p.weightLb) : a.goal === 'fat' ? -1 : a.goal === 'muscle' ? 1 : 0;
  const n = burn + (aim < 0 ? -500 : aim > 0 ? 250 : 0);
  return Math.max(p.sex === 'male' ? 1500 : 1200, Math.round(n / 50) * 50);
};

/** The split that fits how many days they train. */
export const splitFor = (s: State): Split => {
  const n = s.about?.days ?? 3, id = n >= 6 ? 'ppl' : n === 5 ? 'one' : n === 4 ? 'ul' : 'full';
  return { ...fromTemplate(TEMPLATES.find((t) => t.id === id)!, levelsOf(s), styleOf(s)), name: 'My plan' };
};
export const PLAN_DAYS = 28;

/** Saves height and weight, which also starts the weight chart. */
export const setBody = (s: State, today: string, sex: 'male' | 'female', heightIn: number, lb: number): State =>
  logWeight({ ...s, profile: { sex, heightIn, weightLb: lb } }, today, lb);

/** Turns the answers into goals, food targets and a four-week plan. Nothing already logged or planned by hand changes. */
export const finishSetup = (s: State, today: string, plan: boolean): State => {
  const a = s.about ?? {};
  let out: State = { ...s, about: { ...a, at: undefined, again: undefined, done: today } };
  const eats = a.goal === 'muscle' || a.goal === 'fat' || a.goal === 'health' || a.goal === 'all';
  const food = a.again ? habitsOn(s, today).includes('food') : eats;
  // Someone going through it again who skips the habits question keeps the ones they have.
  if (a.habits || !a.again) out = { ...out, goals: setHabits(s.goals, [...(a.habits ?? suggestedHabits(a)), ...(food ? ['food'] : [])], today) };
  if (!s.foodGoals && eats && s.profile && !s.profile.sample) out = { ...out, foodGoals: { calories: caloriesFor(s, today) ?? 0, protein: proteinFor(s.profile.weightLb) } };
  if (plan) {
    const split = splitFor(out), dates = Array.from({ length: PLAN_DAYS }, (_, i) => addDays(today, i));
    const n = a.days ?? 3;
    out = { ...out, splits: [...out.splits, split], days: { ...out.days, ...planMonth(out, split, dates, usualDays(n), today).days } };
  }
  return out;
};
