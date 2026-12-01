# DayWin Android app

The Android app is the same React app wrapped with Capacitor. Reminders are scheduled **on the phone** with
Android's exact alarms, so they fire on time even when DayWin is closed or offline. The website / PWA on Vercel is unchanged.

## Option A: build the APK in Android Studio (on your PC)

1. Install Node 20+, Python 3 is not needed. Open a terminal in this folder (`daywin-react (1)/daywin-react`).
2. `npm ci`
3. `npm run cap:sync` (builds the web app and copies it into `android/`)
4. `npm run cap:open` (opens the `android/` project in Android Studio). Let Gradle sync finish.
5. Plug in the phone (USB debugging on) and press **Run**, or **Build > Build Bundle(s) / APK(s) > Build APK(s)**.
   The file is `android/app/build/outputs/apk/debug/app-debug.apk`.

One command instead of 3 to 5 (needs the Android SDK from Android Studio): `npm run android:apk`.

Every time you change the web code, run `npm run cap:sync` again before building.

## Option B: let GitHub build it

Repo > **Actions** > **Build Android APK** > **Run workflow**. When it is green, open the run and download
**DayWin-apk-N** under *Artifacts*, unzip, copy the `.apk` to your phone and open it
(allow "Install unknown apps" for your file manager or browser once).

### Updating without losing data or permissions

Builds are now signed with a key committed in the repo (`android/app/daywin-ci.keystore`), so every new APK has the
same signature and installs **over** the old one. Data and the notification permission stay. The first build with this
key still needs one uninstall of the older (differently signed) app: export a backup first (Settings > Backup), install,
then restore. After that, just install updates on top.

Also set once on the phone: Notifications allowed, "Alarms & reminders" allowed, Battery set to Unrestricted
(DayWin shows a banner on Today and a row in Notification health when any of these is off).

### Private production key (optional, replaces the committed CI key)

```
keytool -genkeypair -v -keystore daywin.jks -alias daywin -keyalg RSA -keysize 2048 -validity 10000
```

Base64 it (PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("daywin.jks"))`, Linux/macOS: `base64 -w0 daywin.jks`)
and add these repository secrets (Settings > Secrets and variables > Actions):

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_B64` | the base64 text |
| `ANDROID_KEYSTORE_PASSWORD` | keystore password |
| `ANDROID_KEY_ALIAS` | `daywin` |
| `ANDROID_KEY_PASSWORD` | key password |

Keep `daywin.jks` and its passwords safe and never commit it. If you lose it you must uninstall the app to update it.
For Android Studio builds the same signature is used when you set the same four values as environment variables
(`ANDROID_KEYSTORE_PATH` pointing at the file).

## Moving your data from the PWA

The app stores data inside the browser or app that runs it, so the Android app starts empty.

1. In the PWA open **More > Settings > Backup & restore > Back up my data** (saves `daywin-backup-DATE.json`).
2. Send the file to your phone (Drive, WhatsApp, USB).
3. In the Android app open **Settings > Backup & restore > Restore from backup**, pick the file, confirm.
   Your previous data is kept as a safety copy (**Undo last restore**).

## On the phone, once

- Allow notifications when asked. Also allow **Alarms & reminders** if Android asks.
- Battery: DayWin > Battery > **Unrestricted**. Turn off **Pause app activity if unused**.
- Xiaomi / Oppo / Vivo / Samsung: also allow **Autostart** / "Never sleeping apps".
- Check **Settings > Notifications > Notification health**: Status must say **On**. Use **Fire test in 10 s**.

## Test plan

1. Add a task 2 minutes ahead, close the app completely: it notifies on that minute with **Done** and **Snooze 10 min**.
2. Restart the phone: reminders still fire.
3. Tick a task in the app: its reminder disappears. Edit its time: it fires at the new time.
4. Two tasks at 11:30 PM both notify. Water and check-ins stay silent from 10:30 PM to 4:30 AM.
5. Tap **Done** on a notification: the task is ticked and DayWin goes back to the background. **Snooze** returns in 10 minutes.
6. Back button closes sheets first, then goes back, then minimises from Today.

## Limits

- Android allows about 500 alarms per app; DayWin schedules about 280 (7 days) and refreshes them whenever you open it.
  Open the app at least once a week.
- Notification buttons open the app for a moment, then it minimises itself.
- The big category picture is a web-push feature; Android local notifications show text, icon and colour.
- The app declares `USE_EXACT_ALARM` so exact reminders need no extra permission. This is fine for sideloading; a Play Store
  release will need a policy justification.

## Project layout

- `src/lib/native/` platform detection, scheduler, boot (status bar, back button), haptics
- `src/lib/notif/plan.ts` the single planner used by both the web (server push) and the phone (local alarms)
- `android/` the Capacitor Android project (committed); `scripts/generate_android_assets.py` regenerates icons
- `npm run check:plan` real planner test
