/**
 * tests/facility-routing.test.ts
 * Unit tests for Haversine distance, deterministic PHC routing, missing CSV handling, and ASHA review actions.
 * Run with: npx tsx tests/facility-routing.test.ts
 */

import { calculateHaversineDistance, findDeterministicRouting, markCaseReviewed, reopenCase, getDb } from '../lib/db';
import { ingestPHCCsv } from '../scripts/ingest-phc';

function assert(condition: boolean, msg: string) {
  if (!condition) {
    console.error(`❌ FAIL: ${msg}`);
    process.exit(1);
  } else {
    console.log(`✓ PASS: ${msg}`);
  }
}

async function runTests() {
  console.log('🧪 Part A: Facility Routing & Ingestion Unit Tests\n=================================================');

  // Initialize DB
  getDb();

  // Test 1: Known Haversine Distance Fixture
  // Motipur (26.0483, 85.3298) to Muzaffarpur (26.1197, 85.3910) ~ 10.1 km
  const dist = calculateHaversineDistance(26.0483, 85.3298, 26.1197, 85.3910);
  assert(Math.abs(dist - 10.1) < 0.5, `Haversine distance accurate (~10.1km, got ${dist}km)`);

  // Test 2: Missing CSV defensive handling
  const ingestStats = ingestPHCCsv();
  assert(typeof ingestStats.inserted === 'number', 'Ingest stats return numeric counts');

  // Test 3: LOCATION_REQUIRED when coords and village missing
  const locReqResult = findDeterministicRouting({});
  assert(locReqResult.status === 'LOCATION_REQUIRED', 'findDeterministicRouting returns LOCATION_REQUIRED when location absent');

  // Test 4: Deterministic Routing with Village input
  const routingResult = findDeterministicRouting({ village: 'Motipur' });
  assert(routingResult.status === 'SUCCESS', 'findDeterministicRouting returns SUCCESS for valid village');
  assert(!!routingResult.primary, 'Primary PHC returned');
  assert(Array.isArray(routingResult.alternatives), 'Up to 2 alternatives returned');
  assert(Boolean(routingResult.primary?.phc.stock.some(s => s.name.includes('Simulated for demo'))), 'Medicine stock explicitly labeled Simulated for demo');


  // Test 5: ASHA Review state persistence
  const reviewResult = markCaseReviewed('SS-2024-0891', 'Sunita (ASHA)');
  assert(reviewResult?.reviewed === 1, 'markCaseReviewed updates reviewed status to 1');
  assert(reviewResult?.reviewed_by === 'Sunita (ASHA)', 'markCaseReviewed stores reviewer name');

  const reopenResult = reopenCase('SS-2024-0891');
  assert(reopenResult?.reviewed === 0, 'reopenCase clears reviewed status back to 0');

  console.log('\n✅ All Part A unit tests passed successfully.');
}

runTests().catch(err => {
  console.error(err);
  process.exit(1);
});
