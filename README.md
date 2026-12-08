# DayWin

**DayWin** is a personal productivity and daily-routine app for planning tasks, tracking habits, monitoring progress, and staying focused. It combines a React web app/PWA with an Android app built from the same codebase using Capacitor.

> **Project status:** DayWin is under active development and is currently maintained by one developer. The Android APK is distributed for direct installation; the app is not currently published on Google Play.

## What DayWin does

- **Daily planning:** Organise scheduled tasks into time blocks, add your own tasks, and mark work as complete.
- **Progress tracking:** See daily completion, category progress, streaks, perfect days, and historical performance.
- **Calendar:** Browse previous and upcoming days, review task history, and view configured holidays and events.
- **Water tracking:** Track scheduled water breaks alongside the rest of your daily plan.
- **Focus timer:** Run focused work sessions and track focused minutes.
- **Goals:** Create personal goals, set target dates, and update progress.
- **Money tracking:** Record money-related entries and follow an income goal.
- **More personal tools:** Keep notes, review a roadmap, save job links, and maintain a profile.
- **Strict mode:** Optionally lock overdue unfinished tasks as missed so completion history remains consistent.
- **Backup and restore:** Export app data to a JSON backup and restore it later.
- **Notifications and reminders:** Receive scheduled reminders on Android, or configure browser push notifications for the web/PWA version.

The app includes a starter daily schedule. You can adapt the schedule and task list to your own routine.

## Screenshots and downloads

The Android build is currently distributed as an APK rather than through Google Play. Check the repository's **Actions** tab for the documented Android APK workflow and its downloadable build artifacts. A successful workflow run may provide an APK artifact; availability depends on the latest workflow run.

For Android build and device setup details, see [ANDROID.md](daywin-react%20%281%29/daywin-react/ANDROID.md).

## Repository layout

The application source is currently inside the `daywin-react (1)/daywin-react/` directory rather than at the repository root.

```text
daywin-v4/
└── daywin-react (1)/
    └── daywin-react/
        ├── android/                 # Capacitor Android project
        ├── public/                  # Static assets and service-worker files
        ├── scripts/                 # Build, asset-generation and validation scripts
        ├── src/
        │   ├── components/          # Reusable UI components
        │   ├── data.json            # Starter schedule and app data
        │   ├── lib/
        │   │   ├── native/          # Android integration and local reminder scheduler
        │   │   └── notif/           # Reminder planning and web-push integration
        │   └── views/               # Main screens and settings pages
        ├── supabase/
        │   ├── functions/           # Server-side notification Edge Functions
        │   ├── migrations/          # Notification database schema
        │   └── optional/            # Optional scheduled-job SQL
        ├── ANDROID.md               # Detailed Android build and device guide
        ├── capacitor.config.ts
        ├── package.json
        └── vite.config.ts
```

## Technology

- React 18
- TypeScript
- Vite
- Progressive Web App support through `vite-plugin-pwa`
- Capacitor 6 for the Android application
- Supabase (optional web-push/reminder backend)
- Android local notifications for the native APK

## Run the web app locally

### Requirements

- Node.js 20 or later
- npm (included with Node.js)

### Setup

From the repository root:

```bash
cd "daywin-react (1)/daywin-react"
npm ci
```

Start the development server:

```bash
npm run dev
```

Vite prints the local development URL in the terminal. Open that URL in your browser.

### Environment variables

The repository includes an `.env.example` file. Copy it to `.env.local` when configuring the optional Supabase-backed browser push features:

```bash
cp .env.example .env.local
```

Set the values in `.env.local`:

| Variable | Purpose |
| --- | --- |
| `VITE_SUPABASE_URL` | URL of your Supabase project |
| `VITE_SUPABASE_ANON_KEY` | Supabase publishable/anonymous client key |
| `VITE_VAPID_PUBLIC_KEY` | Public VAPID key used by browser push subscriptions |

These are build-time client settings. **Never put a Supabase service-role key, VAPID private key, HMAC secret, database password, or other server credential in a `VITE_*` variable or in frontend code.** Keep server-side secrets in the Supabase project or deployment platform's secret manager.

The core app is local-first and can be built without configuring the optional web-push backend. Without valid Supabase and VAPID configuration, browser push notifications will not be available.

## Build and test

Run a production web build:

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

Run the reminder-planner checks:

```bash
npm run check:plan
```

The planner checks exercise the actual reminder-planning module, including quiet hours, task reminders, water/nudge scheduling, duplicate prevention, and ordering/cap behaviour.

## Build the Android APK

The Android app wraps the same React application with Capacitor. Native Android reminders are scheduled on the device; they do not rely on the web-push server.

### Requirements

- Node.js 20 or later
- JDK 17 or later
- Android Studio with the Android SDK installed

### Build with Android Studio

From the application directory:

```bash
npm ci
npm run cap:sync
npm run cap:open
```

Allow Gradle to sync in Android Studio, then use **Build > Build Bundle(s) / APK(s) > Build APK(s)**.

### Build from the command line

After installing Android Studio and configuring the Android SDK:

```bash
npm run android:apk
```

The script builds the web app, syncs it into the Android project, and runs the Android debug APK build. The expected output is:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

For the GitHub Actions build, device permissions, notification troubleshooting, update/signing notes, and backup migration instructions, read [ANDROID.md](daywin-react%20%281%29/daywin-react/ANDROID.md).

### Android reminder setup

Android may require the user to allow notifications and exact alarms. Some manufacturers also restrict background activity. If reminders stop after the app is closed, check DayWin's notification-health guidance and the device's battery/background and Autostart settings.

## How data and notifications work

DayWin is designed around local-first app state:

- The main app state is stored locally in the browser/app (the current storage key is `daywin.v2`).
- The Android app schedules reminders locally through Capacitor's native notification integration.
- The web/PWA push path is optional. When configured, it uses Supabase Auth, database tables, a service worker, and Supabase Edge Functions to deliver browser push notifications while the app is not open.
- The Supabase notification schema stores notification preferences, push subscriptions, planned reminders, completion markers, and notification actions. It is not the primary store for the app's full task, notes, goal, and money data.
- The app includes JSON backup and restore because local app data does not automatically follow a user between browser profiles or devices.

For web push, the Supabase project needs the database migration in `supabase/migrations/`, the `send-due` and `reminder-action` Edge Functions, and the server-side secrets those functions require. The repository also contains optional SQL for scheduling the notification sender. Review the SQL and function configuration before deploying them to a project you control.

## Security notes

- Do not commit `.env` files, production credentials, database passwords, service-role keys, VAPID private keys, HMAC secrets, or personal data.
- Use your own Android signing keystore for builds you distribute. Store signing material and passwords in a secure secret manager or GitHub Actions secrets; never add private signing material to source control.
- Review the repository and its Git history for accidentally committed credentials before deploying or distributing builds.
- The Supabase client key used in a browser is not a substitute for server-side authorization. Keep Row Level Security enabled and review policies before deploying backend changes.

## Contributing

DayWin is currently maintained by one developer and is still evolving. Contributions, bug reports, and practical suggestions are welcome.

Before proposing a change:

1. Open an issue describing the problem or proposed improvement.
2. Keep pull requests focused and explain how the change was tested.
3. Do not include secrets, private user data, generated build outputs, or signing credentials.
4. For changes to reminders, run `npm run check:plan` and include any relevant test notes.

## Current limitations

- DayWin is not currently listed on Google Play; Android installation is through an APK.
- Browser push notifications require a correctly configured Supabase project and VAPID keys.
- Android reminder reliability depends partly on Android notification, exact-alarm, battery, and manufacturer-specific background settings.
- App data is local-first; the notification backend does not provide full cross-device synchronisation of the app's task and personal data.

## License

No open-source license has been added to this repository yet. Until a license is chosen and added, the source is available for viewing on GitHub, but reuse, modification, and redistribution are not granted by an open-source license. Please do not assume that this repository is MIT-licensed or otherwise open source.

---

**Maintainer:** [bharat238](https://github.com/bharat238)  
**Repository:** [bharat238/daywin-v4](https://github.com/bharat238/daywin-v4)
