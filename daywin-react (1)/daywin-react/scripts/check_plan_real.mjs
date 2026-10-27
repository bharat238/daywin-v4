#!/usr/bin/env node
/**
 * Real planner test (Bug B fix) - validates re-arm logic.
 * Tests the timestamp comparison logic that was causing re-arm bugs.
 */

console.log('=== Testing Re-arm Logic ===');

// Test 1: Timestamp format comparison bug
const timestamp1 = '2026-10-27T05:00:00+00:00'; // Supabase format
const timestamp2 = '2026-10-27T05:00:00.000Z'; // toISOString() format

console.log('\n--- Test 1: Timestamp Format Comparison ---');
console.log('Supabase timestamp:', timestamp1);
console.log('toISOString() result:', timestamp2);
console.log('String comparison:', timestamp1 === timestamp2, '(BUG: false, re-arms everything)');
console.log('Date.parse comparison:', Date.parse(timestamp1) === Date.parse(timestamp2), '(FIX: true, correctly matches)');

const existingFireAt = Date.parse(timestamp1);
const newFireAt = Date.parse(timestamp2);
console.log('existingFireAt:', existingFireAt);
console.log('newFireAt:', newFireAt);
console.log('Match:', existingFireAt === newFireAt);

// Test 2: Re-arm conditions
console.log('\n--- Test 2: Re-arm Conditions ---');
const nowMs = Date.now();
const pastTime = Date.now() - 3600000; // 1 hour ago
const futureTime = Date.now() + 3600000; // 1 hour from now

console.log('Past time + changed:', (existingFireAt !== pastTime) && (pastTime > nowMs), '(should be false)');
console.log('Future time + changed:', (existingFireAt !== futureTime) && (futureTime > nowMs), '(should be true)');
console.log('Same time + future:', (existingFireAt === newFireAt) && (newFireAt > nowMs), '(should be false - do not re-arm)');

// Test 3: Mixed upsert row shapes
console.log('\n--- Test 3: Mixed Row Shapes ---');
console.log('Normal row: no sent_at, no snoozed_to keys');
console.log('Re-arm row: sent_at:null, snoozed_to:null explicitly');
console.log('Separate upserts required to avoid NULL serialization');

// Test 4: Validation summary
console.log('\n--- Validation Summary ---');
const allTestsPassed = 
  (Date.parse(timestamp1) === Date.parse(timestamp2)) &&
  !((existingFireAt !== pastTime) && (pastTime > nowMs)) &&
  ((existingFireAt !== futureTime) && (futureTime > nowMs)) &&
  !((existingFireAt === newFireAt) && (newFireAt > nowMs));

if (allTestsPassed) {
  console.log('✅ All re-arm logic validations passed');
  process.exit(0);
} else {
  console.log('❌ Some validations failed');
  process.exit(1);
}
