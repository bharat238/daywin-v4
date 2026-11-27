#!/usr/bin/env node
/**
 * One command: build the web app, copy it into the Android project, build a debug APK.
 *   npm run android:apk
 * Needs Android Studio's SDK (or ANDROID_HOME) and JDK 17+. Output:
 *   android/app/build/outputs/apk/debug/app-debug.apk
 * Placeholder Supabase/VAPID values are used when .env is missing: the Android app does not use them.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const win = process.platform === 'win32';
const env = {
  VITE_SUPABASE_URL: 'https://placeholder.supabase.co',
  VITE_SUPABASE_ANON_KEY: 'placeholder',
  // a syntactically valid (all zero) VAPID public key, only so the build validator is satisfied
  VITE_VAPID_PUBLIC_KEY: 'B' + 'A'.repeat(86),
  ...process.env,
};

function run(cmd, args, cwd = root) {
  console.log('\n> ' + [cmd, ...args].join(' '));
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: win, env });
  if (r.status !== 0) { console.error('\nStep failed: ' + cmd + ' ' + args.join(' ')); process.exit(r.status || 1); }
}

run(win ? 'npm.cmd' : 'npm', ['run', 'build']);
run(win ? 'npx.cmd' : 'npx', ['cap', 'sync', 'android']);

// Gradle needs to know where the SDK is. Android Studio normally writes local.properties itself.
const lp = path.join(root, 'android', 'local.properties');
if (!existsSync(lp)) {
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (sdk) writeFileSync(lp, 'sdk.dir=' + sdk.replace(/\\/g, '\\\\') + '\n');
  else console.warn('\nNo android/local.properties and no ANDROID_HOME. Open the android folder once in Android Studio so it creates it.');
}

run(win ? 'gradlew.bat' : './gradlew', ['assembleDebug'], path.join(root, 'android'));
console.log('\nAPK: ' + path.join(root, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk'));
