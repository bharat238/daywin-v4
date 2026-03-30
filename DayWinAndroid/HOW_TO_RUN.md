# DayWin Android App — How To Run

## What You Need
- Android Studio installed on PC
- Your Android phone with USB cable
- Node.js installed on PC

---

## Step 1 — Run BUILD_STEPS.bat (Windows) or BUILD_STEPS.sh (Mac/Linux)

Double-click `BUILD_STEPS.bat` on Windows.
This will:
1. Run `npm run build` inside obsessiondashboard-main/
2. Copy the built files into `app/src/main/assets/`

After this, you will see files like `index.html` inside the assets/ folder.

---

## Step 2 — Open in Android Studio

1. Open Android Studio
2. Click **File → Open**
3. Select the **DayWinAndroid** folder
4. Wait for Gradle sync to finish (2-5 minutes)
5. If it asks to upgrade Gradle, click **Don't remind me**

---

## Step 3 — Enable USB Debugging on your phone

1. Open **Settings** on phone
2. Go to **About Phone**
3. Tap **Build Number** 7 times fast
4. Go back → **Developer Options** → enable **USB Debugging**
5. Connect phone to PC with USB cable
6. Phone will show a popup — tap **Allow**

---

## Step 4 — Run the App

1. In Android Studio, select your phone from the device dropdown
2. Click the green **▶️ Run** button
3. App builds and installs on your phone (1-2 minutes)
4. DayWin opens on your phone!

---

## Step 5 — Test Dynamic Ring Icon

1. Open DayWin on your phone
2. Log in with your account
3. Tick any task (e.g. Morning Prayer)
4. Press the home button to go to home screen
5. Look at the DayWin icon — the ring fills up! 🎉

---

## How The Icon Updates

```
You tick a task
      ↓
React saves to localStorage (on phone)
      ↓
Kotlin bridge reads the task data
      ↓
DayWinIconManager draws new ring bitmap
      ↓
Home screen icon updates instantly
```

No internet needed. No Netlify needed. Works completely offline!
Only Supabase login needs internet (one time).

---

## If You Update the React App

Run BUILD_STEPS.bat again — it will rebuild and copy new files into assets/.
Then Run in Android Studio again.
