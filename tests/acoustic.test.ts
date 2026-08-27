/**
 * tests/acoustic.test.ts
 * Unit tests for Moat 1 — acoustic DSP feature extractor.
 */
import { extractAcousticFeatures, simulatedVitals } from "../lib/acoustic/features";

let pass = 0; let fail = 0;
function test(name: string, fn: () => void) {
  try { fn(); console.log(`✓ PASS: ${name}`); pass++; }
  catch (e: any) { console.log(`✗ FAIL: ${name}\n  ${e.message}`); fail++; }
}
function expect<T>(val: T) {
  return {
    toBe: (expected: T) => { if (val !== expected) throw new Error(`Expected ${expected}, got ${val}`); },
    toBeGreaterThanOrEqual: (n: number) => { if ((val as number) < n) throw new Error(`Expected >= ${n}, got ${val}`); },
    toBeLessThanOrEqual: (n: number) => { if ((val as number) > n) throw new Error(`Expected <= ${n}, got ${val}`); },
    toBeOneOf: (opts: T[]) => { if (!opts.includes(val)) throw new Error(`Expected one of [${opts.join(",")}], got ${val}`); },
  };
}

console.log("\n🧪 Moat 1 — Acoustic Vitals DSP Tests");
console.log("=".repeat(42));

test("simulatedVitals returns AcousticVitals shape", () => {
  const v = simulatedVitals("test");
  expect(typeof v.speechPauseRatio).toBe("number");
  expect(typeof v.syllableRate).toBe("number");
  expect(typeof v.coughEvents).toBe("number");
  expect(typeof v.meanEnergy).toBe("number");
  expect(v.provider).toBe("simulated-fallback");
});

test("acousticRiskDelta is always 0, 1, or 2", () => {
  for (let i = 0; i < 20; i++) {
    const v = simulatedVitals();
    expect(v.acousticRiskDelta).toBeOneOf([0, 1, 2] as (0|1|2)[]);
  }
});

test("speechPauseRatio is between 0 and 1", () => {
  const v = simulatedVitals();
  expect(v.speechPauseRatio).toBeGreaterThanOrEqual(0);
  expect(v.speechPauseRatio).toBeLessThanOrEqual(1);
});

test("extractAcousticFeatures handles empty buffer (short audio fallback)", () => {
  const buf = new ArrayBuffer(8); // too short
  const v = extractAcousticFeatures(buf);
  expect(v.provider).toBe("simulated-fallback");
});

test("extractAcousticFeatures handles real PCM f32 buffer of silence", () => {
  // 1 second of silence at 16kHz = 16000 f32 samples = 64000 bytes
  const buf = new ArrayBuffer(16000 * 4);
  const v = extractAcousticFeatures(buf, 16000);
  // Silence = high pause ratio
  expect(v.speechPauseRatio).toBeGreaterThanOrEqual(0.5);
  expect(v.coughEvents).toBe(0);
});

test("monotonic property: delta can never be negative", () => {
  for (let i = 0; i < 50; i++) {
    const v = simulatedVitals();
    if (v.acousticRiskDelta < 0) throw new Error("Delta is negative — monotonic violation!");
  }
});

test("explanation is a non-empty string", () => {
  const v = simulatedVitals();
  if (!v.explanation || v.explanation.length < 5) throw new Error("Explanation too short");
});

console.log(`\n${pass + fail === 0 ? "No tests" : `✅ Results: ${pass} passed, ${fail} failed.`}`);
if (fail > 0) process.exit(1);