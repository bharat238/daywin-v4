# DayWin (React + TypeScript + Vite)

Habit, task, water, money and goal tracker. Same app as the HTML prototype, rebuilt as real React components.

## Run
    npm install
    npm run dev        # http://localhost:5173
    npm run build      # production build in dist/
    npm run preview

## Add character images (Quote card)
Drop .webp/.png/.jpg files into src/assets/characters/. They rotate by day of year, same index as the quotes. No code change needed.

## Structure
- src/lib/core.ts     state (S, ui), schedule + stats logic, localStorage (daywin.v2)
- src/lib/actions.ts  every user action (A.tab, A.tog, ...)
- src/lib/forms.ts    form submit handlers
- src/lib/nav.ts      back-button history + WhatsApp-style tab swipe
- src/views/          Today, Stats, Money, Calendar, More, Pages, Onboarding
- src/components/     ui, graphics (rings, flame, water badge), Sheet
- src/styles.css      all styling incl. dark theme

## Notes
- 25 characters ship in src/assets/characters/ (numbered, converted to WebP, about 1.3 MB total). Order = file name order.
