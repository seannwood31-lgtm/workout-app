// The online database for groups. Both values are meant to be public: what each person can read
// and change is enforced by the rules in supabase/migrations, not by hiding the key.
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://byadlysmbwmqmfuaujtv.supabase.co';
export const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? 'sb_publishable_L3AWliJTnzf4M8lllg6csg_3c-i6YoH';
/** Where invite links, password emails and the slideshow point: the GitHub Pages copy, which has no Netlify badge. The Netlify copy works the same. */
export const APP_URL = process.env.EXPO_PUBLIC_APP_URL ?? 'https://seannwood31-lgtm.github.io/workout-app';
/** The shared preview can't reach the database, so it runs on sample data. */
export const DEMO = process.env.EXPO_PUBLIC_DEMO === '1';
/** The how-to slideshow the Help tab opens. */
export const GUIDE_URL = `${APP_URL}/guide.pdf`;
