/**
 * tests/hash-chain.test.ts
 * Unit tests for Moat 4 — SHA-256 hash-chain audit ledger.
 */
import Database from "better-sqlite3";
import { createHash } from "crypto";

let pass = 0; let fail = 0;
function test(name: string, fn: () => void) {
  try { fn(); console.log(`? PASS: ${name}`); pass++; }
  catch (e: any) { console.log(`? FAIL: ${name}\n  ${e.message}`); fail++; }
}

console.log("\n?? Moat 4 — Hash-Chain Audit Ledger Tests");
console.log("=".repeat(44));

// Minimal in-memory implementation to test the algorithm in isolation
const GENESIS = "0".repeat(64);

function computeHash(prev: string, type: string, payload: string, ts: string): string {
  return createHash("sha256").update(prev + type + payload + ts).digest("hex");
}

interface Event { type: string; payload: string; ts: string; hash: string; }

function buildChain(events: Omit<Event, "hash">[]): Event[] {
  let prev = GENESIS;
  return events.map(e => {
    const hash = computeHash(prev, e.type, e.payload, e.ts);
    prev = hash;
    return { ...e, hash };
  });
}

function verifyChain(events: Event[]): { valid: boolean; brokenAt?: number } {
  let prev = GENESIS;
  for (let i = 0; i < events.length; i++) {
    const expected = computeHash(prev, events[i].type, events[i].payload, events[i].ts);
    if (expected !== events[i].hash) return { valid: false, brokenAt: i + 1 };
    prev = events[i].hash;
  }
  return { valid: true };
}

const rawEvents = [
  { type: "TRIAGE_COMPLETE",   payload: '{"urgency":"moderate"}', ts: "2026-08-27T00:00:01Z" },
  { type: "ACOUSTIC_ELEVATION",payload: '{"delta":1}',            ts: "2026-08-27T00:00:02Z" },
  { type: "VERIFICATION_DONE", payload: '{"verified":true}',      ts: "2026-08-27T00:00:03Z" },
  { type: "ROUTING_MATCH",     payload: '{"phc":"PHC Motipur"}',  ts: "2026-08-27T00:00:04Z" },
  { type: "FOLLOWUP_SCHEDULED",payload: '{"callbackHours":24}',   ts: "2026-08-27T00:00:05Z" },
];

test("Chain of 5 events verifies as valid", () => {
  const chain = buildChain(rawEvents);
  const r = verifyChain(chain);
  if (!r.valid) throw new Error(`Chain invalid at event ${r.brokenAt}`);
});

test("Tampered payload breaks chain at correct position", () => {
  const chain = buildChain(rawEvents);
  chain[2] = { ...chain[2], payload: '{"verified":false}' }; // tamper event 3
  const r = verifyChain(chain);
  if (r.valid) throw new Error("Expected chain to be broken");
  if (r.brokenAt !== 3) throw new Error(`Expected broken at 3, got ${r.brokenAt}`);
});

test("Tampered hash breaks chain", () => {
  const chain = buildChain(rawEvents);
  chain[0] = { ...chain[0], hash: "a".repeat(64) };
  const r = verifyChain(chain);
  if (r.valid) throw new Error("Expected chain to be broken");
  if (r.brokenAt !== 1) throw new Error(`Expected broken at 1 (tampered hash self-check), got ${r.brokenAt}`);
});

test("Empty chain is valid", () => {
  const r = verifyChain([]);
  if (!r.valid) throw new Error("Empty chain should be valid");
});

test("Genesis hash is always 64 zeros", () => {
  if (GENESIS.length !== 64) throw new Error(`Genesis hash length: ${GENESIS.length}`);
  if (!/^0+$/.test(GENESIS)) throw new Error("Genesis not all zeros");
});

test("Same input always produces same hash (deterministic)", () => {
  const h1 = computeHash("prev", "TYPE", '{"x":1}', "2026-01-01T00:00:00Z");
  const h2 = computeHash("prev", "TYPE", '{"x":1}', "2026-01-01T00:00:00Z");
  if (h1 !== h2) throw new Error("Hash is not deterministic");
});

test("Different payloads produce different hashes", () => {
  const h1 = computeHash("prev", "TYPE", '{"x":1}', "2026-01-01T00:00:00Z");
  const h2 = computeHash("prev", "TYPE", '{"x":2}', "2026-01-01T00:00:00Z");
  if (h1 === h2) throw new Error("Collision detected");
});

console.log(`\n? Results: ${pass} passed, ${fail} failed.`);
if (fail > 0) process.exit(1);
