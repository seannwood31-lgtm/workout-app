# S&J Fitness

A phone app to plan and log workouts, track daily goals, see your strength by body part, and keep a group accountable. Built with Expo (React Native).

## Run it

You need [Node](https://nodejs.org) 22.18 or newer.

```
npm install
npm start
```

Scan the QR code with the Camera app on an iPhone that has [Expo Go](https://expo.dev/go). The phone and the computer must be on the same Wi-Fi. Press `w` to open it in a browser instead.

## What's in it

- **Today**: the Catholic Church's Gospel of the day and a prayer, your daily habits and Discipline Score, the day's workout, calories and protein.
- **Body**: tap a muscle for its best exercises and your level, from Beginner to Elite. Track weight, measurements, records and photos, and look up any exercise.
- **Calendar**: what you did each day, monthly completion and Perfect Days, a weekly report and a year in review.
- **Group**: invite friends with a link, see each other's workouts and how many goals were done, rank by points, run challenges, pick an accountability partner, and share prayer requests and wins. Each person can change only their own.
- **Lifts**: get a workout for any body part, set for your level, design your own split with the plus button, and lay it out over a whole month.
- **Colors**: tap the three dots at the top of Today.

## Accounts and groups

Accounts and shared logs live in a [Supabase](https://supabase.com) project. The tables and the rules for who can see and change what are in `supabase/migrations/`. The address and key in `src/config.ts` are meant to be public; the rules do the protecting.

- Your group sees your workouts, how many of your goals you did each day, splits and level for each muscle (splits and levels can be hidden). What your goals are is private: the server sends group mates only counts and scores (`group_marks()`), and `people.goals` and `days.data` can be read back only through `my_goals()` and `my_days()`. Food, prayers, journal, notes, birth date, measurements, height and weight are private to you. Progress photos stay on the phone unless you send one to the group chat.
- The app works offline and sends changes when it reconnects.
- In Supabase, turn off **Authentication > Sign In / Providers > Email > Confirm email**, or new accounts wait for an email that may never arrive.
- "Forgot password?" needs two settings. Supabase's own email service only writes to members of the project's team, so set up **Authentication > Emails > SMTP Settings** with a real mailbox, such as Gmail (`smtp.gmail.com`, port 465, an app password). Then set **Authentication > URL Configuration > Site URL** to `https://seannwood31-lgtm.github.io/workout-app/`, because that is where the link in the email goes.
- A free Supabase project pauses after about a week without use. Open the project in Supabase and resume it.

To use another database, set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_KEY`.

## Put it online

The app is on two addresses with the same accounts and groups. https://seannwood31-lgtm.github.io/workout-app/ (GitHub Pages) has no badge, so give people that one: invite links, password emails and the slideshow point there. https://workout-app-0nuc.netlify.app is the Netlify copy, and invites already sent with it keep working. Since 2027-01-02 only GitHub Pages gets updates. The Netlify copy stays at the version of that day, and `netlify.toml` skips every build to save its monthly credits. People still on the old copy use the same database, so database changes must not break it. If the address changes, update `APP_URL` in `src/config.ts`.

`.github/workflows/site.yml` runs the type check, tests and a web build on every push, and publishes the GitHub Pages copy.

## Welcome and setup

`src/Welcome.tsx` is the first screen and the account form. A new account then gets the questions in `src/Setup.tsx`, one per screen. `src/onboarding.ts` turns the answers into habits, food targets and a four-week plan, and every question says what its answer changes. Accounts made before setup existed are never sent there; they can start it from **Change goals**. Calories use the Mifflin-St Jeor formula, for adults only. Sign-in is by email: Apple needs a paid developer account and Google needs a Google Cloud project.

Daily reminders are calendar files in `public/`. The alerts described below are for the group chat and support.

## Group chat and nudges

`src/Chat.tsx`. A nudge is a chat message with the person it was meant for, and its words can be edited first. The chat refreshes every 4 seconds while open and with the 30-second sync otherwise. Unread counts are kept on each phone. Only the group's members can read or write it, enforced in the database.

### Notifications

Each new chat message or nudge alerts everyone else in the group who turned notifications on, from the card on the Group tab or in its Settings. On an iPhone (iOS 16.4 or newer) this works only when the app is opened from the Home Screen.

A new row in `messages` fires a trigger that calls `private.send_alert(people, title, body, page)`, which any other feature can use too. It queues the alert and calls the `push` edge function (`supabase/functions/push`, deployed without JWT checks because it can only send what is queued, once). `public/sw.js` shows the alert, and `src/push.ts` turns it on and off. The keys that sign alerts were made by the function and are stored in `private.push_keys`. Don't replace them, or everyone has to turn notifications on again. To set up another database, change the address in the `push` migration, deploy the function and call it once with `{}` so that it makes its keys.

### Photos in the chat

`src/SharePhoto.tsx`. Photos are re-encoded, so no location data goes with them, and stored as rows in `message_photos` rather than files with links. Only `send_photo()` can add one, and it refuses anyone under 18 or with no birth date saved. Deleting the message, leaving the group or deleting the account removes the photo.

### Profile pictures

`src/Face.tsx` sets and shows them. The phone cuts the photo to a 256-pixel square before sending it, so no location data goes with it. They are rows in `faces`, readable only by the person and their group, and each phone downloads one again only when its `version` changes. `faces` goes with the account.

## Live support

`src/Support.tsx`, in the Help tab. Anyone signed in can message the people who run the app, in any group or none. Only that person and support can read the chat. Support sees everyone's chats there instead, with the person's name and nothing else about them. Who is on support is the `support_staff` table, changed by hand in Supabase, never from the app. A chat refreshes every 4 seconds while open, and the number on the Help tab with the 30-second sync. Someone can send 20 messages in 10 minutes. A new message alerts everyone on support, and an answer alerts the person, on phones with notifications on.

## Degen tab

`src/degen.ts` has the rules for blackjack, roulette and the fight, and `src/Degen.tsx` and `src/Fight.tsx` draw them. Blackjack and roulette bet this week's leaderboard points, never money, and need a birth date showing 18 or older. The server deals, spins and keeps score (`supabase/migrations/20261231002000_gamble_points.sql`), so a result can't be faked and the deck can't be read. Someone can bet a fifth of the points they earned this week, plus winnings, minus losses, so a fifth is the most they can lose. Winnings have no cap. Group mates can also bet points on a fight at American odds (`supabase/migrations/20261231010000_fight_bets.sql`): the other person has to accept, the odds are fixed when the bet is offered, the loser pays the winner, and the same weekly limit covers all three games. The odds sums in `src/degen.ts` and that migration have to match. Logs, streaks and Discipline Scores don't change. The preview plays the same rules on the phone (`src/table.ts`). `private.week_points()` has to match `weekPoints()` in `src/logic.ts`. The fight uses only what a group can already see: logged lifts, shared body levels and points earned over 1 week, 2 weeks or 1 month (gambling doesn't count). Whoever has the edge is favored (up to 92%), and whoever has more points lands the better punches.

## How levels work

A body part's level is the average of every lift logged for it, with big compound lifts counting more. Each lift uses the best set from its three best workouts of the last 90 days it was trained. A set typed in on Body fills in until there are three.


Targets come from [Strength Level](https://strengthlevel.com/strength-standards)'s averages, read on 2026-12-30, scaled to body weight and height in `src/strength.ts`. Growth with body weight was fitted to their bench press table and is used for every lift that has a weight. Push-ups, pull-ups, dips and sit-ups are scored in reps. The height rule is our own estimate based on [Ford et al. 2000](https://pubmed.ncbi.nlm.nih.gov/10956351/).

## How workouts are built

`src/plan.ts` puts the heavy compound lift first, then lighter compounds, then single-muscle work. One body part gets 9 to 13 sets, near the 10 sets a week per muscle in [ACSM's 2026 guidelines](https://acsm.org/resistance-training-guidelines-update-2026/). Exercise choices are our own. The suggested protein target is 1.6 g per kg of body weight.

## Plan my month by chat

`src/ask.ts` reads requests like "chest twice a week, abs 3 days a week, cardio daily" and `src/PlanChat.tsx` is the chat. It is a set of rules inside the app, with no AI service, account or cost. It knows body parts, days, how often, minutes, home or gym, and changes like "move chest to Friday". Anything else gets "I didn't catch a workout in that". To teach it a word, add it to a `say(...)` line and a case to `tests/ask.test.ts`.

## Help tab

It opens `GUIDE_URL` in `src/config.ts`. For now that is `public/guide.pdf`, a copy of the Canva slideshow. The Canva links so far either ask visitors to sign in or let anyone edit the slides. Once there is a view-only public link, put it there and delete the PDF.

## Commands

- `npm test`: tests for the rules
- `npm run typecheck`: type check
- `npm run preview`: pack a one-file web version with sample data into `preview/`

The day's Mass readings follow the US calendar. Which passages belong to each day comes from [catholic-readings-api](https://github.com/cpbjr/catholic-readings-api) (MIT, Copyright (c) 2025 cpbjr). The bishops' own wording is under copyright, so the text is the World English Bible, Catholic edition, with a link to the official page. `public/readings` covers December 2026 to December 2027; to add a year, run `scripts/readings.mjs` and move `LAST` in `src/readings.ts`. After the last month, the app goes back to its own list of verses.

Bible verses are from the [World English Bible](https://ebible.org/web/), which is in the public domain. The lift drawings are from [Open Exercise Art](https://github.com/AlexMollard/Open-Exercise-Art) by Alex Mollard, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), resized and recolored; the copies in `assets/lifts` keep that license. They were AI-made and checked by their author, and each was checked here against its lift. The body figure is from [react-native-body-highlighter](https://www.npmjs.com/package/react-native-body-highlighter) (MIT).
