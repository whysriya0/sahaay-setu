/**
 * tests/cluster.test.ts
 * Unit tests for Moat 2 — DBSCAN clustering.
 */
import { dbscan } from "../lib/clustering/dbscan";
import type { ClusterPoint } from "../lib/clustering/dbscan";

let pass = 0; let fail = 0;
function test(name: string, fn: () => void) {
  try { fn(); console.log(`✓ PASS: ${name}`); pass++; }
  catch (e: any) { console.log(`✗ FAIL: ${name}\n  ${e.message}`); fail++; }
}

console.log("\n🧪 Moat 2 — DBSCAN Cluster Radar Tests");
console.log("=".repeat(42));

// 5 points tightly clustered in Muzaffarpur
function makePt(i: number): ClusterPoint {
  return {
    id: `CASE-${i}`,
    lat: 26.1197 + (Math.random() - 0.5) * 0.02,
    lng: 85.3910 + (Math.random() - 0.5) * 0.02,
    symptomHash: "fever+joint-pain",
    createdAt: new Date(Date.now() - i * 3600 * 1000 * 12).toISOString(),
    village: "Muzaffarpur",
  };
}

const tightPoints: ClusterPoint[] = Array.from({ length: 6 }, (_, i) => makePt(i));

test("DBSCAN finds cluster of 6 tight points (minPts=4)", () => {
  const clusters = dbscan(tightPoints, 5, 7, 4);
  if (clusters.length === 0) throw new Error("Expected at least 1 cluster");
});

test("Cluster has centroid lat/lng", () => {
  const clusters = dbscan(tightPoints, 5, 7, 4);
  const c = clusters[0];
  if (typeof c.centroidLat !== "number") throw new Error("centroidLat missing");
  if (typeof c.centroidLng !== "number") throw new Error("centroidLng missing");
});

test("Cluster dominant symptom is fever+joint-pain", () => {
  const clusters = dbscan(tightPoints, 5, 7, 4);
  if (clusters[0].dominantSymptom !== "fever+joint-pain") throw new Error(`Got: ${clusters[0].dominantSymptom}`);
});

test("DBSCAN returns empty for sparse points below minPts", () => {
  const sparse: ClusterPoint[] = [
    { id: "A", lat: 26.1, lng: 85.3, symptomHash: "fever", createdAt: new Date().toISOString() },
    { id: "B", lat: 25.9, lng: 85.0, symptomHash: "fever", createdAt: new Date().toISOString() },
    { id: "C", lat: 26.5, lng: 86.0, symptomHash: "fever", createdAt: new Date().toISOString() },
  ];
  const clusters = dbscan(sparse, 5, 7, 4);
  if (clusters.length > 0) throw new Error(`Expected 0 clusters, got ${clusters.length}`);
});

test("Cluster caseIds count matches input points", () => {
  const clusters = dbscan(tightPoints, 5, 7, 4);
  const total = clusters.reduce((s, c) => s + c.caseIds.length, 0);
  if (total < 4) throw new Error(`Expected at least 4 cases in clusters, got ${total}`);
});

test("Points far apart do not cluster together", () => {
  const far: ClusterPoint[] = [
    { id: "X", lat: 26.1, lng: 85.3, symptomHash: "fever", createdAt: new Date().toISOString() },
    { id: "Y", lat: 26.1, lng: 85.3, symptomHash: "fever", createdAt: new Date().toISOString() },
    { id: "Z", lat: 26.1, lng: 85.3, symptomHash: "fever", createdAt: new Date().toISOString() },
    { id: "W", lat: 26.1, lng: 85.3, symptomHash: "fever", createdAt: new Date().toISOString() },
    { id: "Q", lat: 12.9, lng: 77.5, symptomHash: "fever", createdAt: new Date().toISOString() }, // Bangalore
  ];
  const clusters = dbscan(far, 5, 7, 4);
  const maxSize = Math.max(...clusters.map(c => c.caseIds.length));
  if (maxSize > 4) throw new Error(`Cluster size ${maxSize} too large — distant point merged`);
});

console.log(`\n✅ Results: ${pass} passed, ${fail} failed.`);
if (fail > 0) process.exit(1);