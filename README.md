# Ember

Personal PWA: 1000 kcal ring, 5 one-tap foods, steps, weight check-ins, alcohol-free streak, trends, themes and data export.
React + Vite + CSS Modules + Supabase, deployed on Vercel.

## Setup

1. **Create the tables** (one time)
   Supabase → SQL Editor → New query → paste everything from `supabase/schema.sql` → Run.
   It only creates new `dl_` tables and their security rules. Nothing else in the shared project is touched.

2. **Add your keys**
   Copy `.env.example` to `.env` and paste in the same `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` Nourish uses.

3. **Run it**
   ```bash
   npm install
   npm run dev
   ```
   Sign in with your usual email + password.

4. **Deploy**
   Push to GitHub → import in Vercel → add the two `VITE_` env variables in Vercel → Deploy.
   On your phone, open the site → browser menu → "Add to Home screen".

## Where things live

| What | File |
| --- | --- |
| Food names + calories | Settings → Your foods (defaults in `src/lib/foods.js`) |
| Theme colours | `src/styles/global.css` (one block per theme) |
| Theme unlock days | `src/lib/themes.js` |
| Streak rules | `src/lib/stats.js` |
| Export / import format | `src/lib/exportImport.js` |
| Loading + saving data | `src/hooks/useData.js` |
| Today screen pieces | `src/components/today/` |
| Charts | `src/components/charts.jsx` |
| Milestones | `src/lib/milestones.js` |
| Weekly recap | `src/lib/recap.js`, `src/components/recap/` |

## Database updates

Run these once in Supabase -> SQL Editor, in this order, if you haven't yet:
1. `supabase/add-gym.sql` (gym sessions + weekly gym goal)
2. `supabase/add-v2.sql` (editable food names/calories)
3. `supabase/add-v3.sql` (rough day, water, meds, tags, if-then plans)
4. `supabase/add-v4.sql` (gym rest days)
5. `supabase/add-v5.sql` (Things I'm Proud Of diary)
6. `supabase/add-v6.sql` (weight plan in settings, for plan check-ins)
7. `supabase/add-v7.sql` (Care page: Lumi & Mimi's tables, safe if they already exist)
8. `supabase/add-v8.sql` (meal plan mode: protein for food logs + meal plan settings)

(`supabase/schema.sql` has everything, for a brand-new setup.)

## Rules built in

- **Past days**: use the ‹ › arrows on Today to fill in yesterday or any earlier day.
- **Weight trend**: the bold line is a 7-day average of daily lowest weights; "Trend / week" is based on it.
- **Celebrations**: confetti at alcohol-free milestones (3, 7, 14, 30… days), logging streaks (7, 30, 60…), theme unlocks and when you hit your weekly gym goal. Each one shows once per device.
- **Weekly recap**: a story of your week. A banner appears on Sunday and Monday; Settings → Weekly recap opens it any time.
- **Gym calories** are tracked separately and never change the food ring.
- **Rough day mode** (🌧 on Today): going over the cap shows no red, and the day still counts for your streak.
- **Weekly budget**: the bar under the ring shows this week's calories against cap × 7.
- **Water + meds**: + Glass adds 250 ml; the meds tick is one tap a day. Water goal is in Settings.
- **Day tags** (period, salty food, sore, low mood, bad sleep, meds changed) show as small markers on the weight chart.
- **I'm struggling** shows the if-then plans you wrote in Settings → My plans for hard moments.

- **Days use your phone's local date**, so a 1 AM log counts for the right day.
- **Weight** can be logged many times a day; charts use each day's **lowest**.
- **Calories over the cap** turn the ring red and show how far over.
- **Logging streak** uses "never miss twice": one missed day is forgiven, two in a row reset it.
- **Alcohol-free streak** counts consecutive ✓ days. Tap any past dot in the grid to fill in a day you forgot (cycles: ✓ → slip → clear).
- **Themes** unlock by total days logged (Candy at 7, Matcha at 30), so a broken streak never takes one away.

## Export / import

Settings → Your data:
- **Export JSON**: everything, with `schemaVersion: 1`. This is the file a future app imports.
- **Export CSV**: one sheet with all entries, for Google Sheets / Excel.
- **Import JSON**: adds entries from an export file. Nothing is deleted or duplicated.
