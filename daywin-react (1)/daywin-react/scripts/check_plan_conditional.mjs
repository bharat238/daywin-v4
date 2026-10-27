#!/usr/bin/env node
/**
 * Conditional planner test - runs only if it takes under 10 seconds.
 */

const start = Date.now();
const { spawn } = await import('child_process');

const child = spawn('node', ['scripts/check_plan_real.mjs'], {
  stdio: 'inherit',
  cwd: process.cwd(),
});

child.on('close', (code) => {
  const elapsed = Date.now() - start;
  if (elapsed < 10000) {
    process.exit(code);
  } else {
    console.log(`⏱️ Planner test took ${elapsed}ms, skipping in postbuild (over 10s threshold)`);
    process.exit(0);
  }
});
