# Workout app

A phone app to plan and log workouts, track daily goals, see your strength by body part, and keep a group accountable. Built with Expo (React Native).

## Run it

You need [Node](https://nodejs.org) 22.18 or newer.

```
npm install
npm start
```

Scan the QR code with the Camera app on an iPhone that has [Expo Go](https://expo.dev/go). The phone and the computer must be on the same Wi-Fi. Press `w` to open it in a browser instead.

## What's in it

- **Today**: plan any day, tick off sets, track daily goals.
- **Body**: tap a muscle for its best exercises and your level, from Beginner to Elite.
- **Calendar**: what you did each day and whether you met your goals.
- **Group**: weekly commitments and who is keeping up.

## Not done yet

Everything is saved on the one phone. Friends in the Group tab are samples until the app has accounts and a shared database.

## How levels work

Targets come from [Strength Level](https://strengthlevel.com/strength-standards)'s averages, read on 2026-12-30, scaled to body weight and height in `src/strength.ts`. Growth with body weight was fitted to their bench press table and is used for every lift. The height rule is our own estimate based on [Ford et al. 2000](https://pubmed.ncbi.nlm.nih.gov/10956351/).

## Commands

- `npm test`: tests for the rules
- `npm run typecheck`: type check
- `npm run preview`: pack a one-file web version into `preview/`

The body figure is from [react-native-body-highlighter](https://www.npmjs.com/package/react-native-body-highlighter) (MIT).
