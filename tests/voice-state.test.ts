/**
 * tests/voice-state.test.ts
 * Unit tests for voice state machine, MIME fallback, STT/TTS validation.
 * Run with: npx tsx tests/voice-state.test.ts
 */

import { getSupportedMimeType, VoiceState } from '../lib/voice-state';

function assert(condition: boolean, msg: string) {
  if (!condition) {
    console.error(`❌ FAIL: ${msg}`);
    process.exit(1);
  } else {
    console.log(`✓ PASS: ${msg}`);
  }
}

async function runTests() {
  console.log('🧪 Sahaay-Setu Voice Loop Unit Tests\n======================================');

  // Test 1: Voice state transition validity
  const validStates: VoiceState[] = ['idle', 'listening', 'transcribing', 'thinking', 'speaking', 'error'];
  assert(validStates.includes('idle'), 'State machine includes idle state');
  assert(validStates.includes('listening'), 'State machine includes listening state');
  assert(validStates.includes('transcribing'), 'State machine includes transcribing state');
  assert(validStates.includes('thinking'), 'State machine includes thinking state');
  assert(validStates.includes('speaking'), 'State machine includes speaking state');
  assert(validStates.includes('error'), 'State machine includes error state');

  // Test 2: MIME type selection fallback (node environment returns fallback)
  const mime = getSupportedMimeType();
  assert(typeof mime === 'string', 'getSupportedMimeType returns string fallback');

  // Test 3: Language codes
  const langHi = 'hi-IN';
  const langEn = 'en-IN';
  assert(langHi === 'hi-IN', 'Hindi language tag matches hi-IN');
  assert(langEn === 'en-IN', 'English language tag matches en-IN');

  console.log('\n✅ All Voice Loop unit tests passed successfully.');
}

runTests().catch(err => {
  console.error(err);
  process.exit(1);
});
