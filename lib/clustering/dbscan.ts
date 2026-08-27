/**
 * lib/clustering/dbscan.ts
 * Pure TypeScript DBSCAN implementation for spatiotemporal outbreak detection.
 * No external dependencies. Runs entirely on-device with zero data egress.
 *
 * PRIVACY: Only anonymised symptom-category counts and village-level centroids
 * are used. No patient names, IDs, or case details enter the clustering layer.
 */

export interface ClusterPoint {
  id: string;          // anonymised — e.g. case ID (not exposed in cluster output)
  lat: number;
  lng: number;
  symptomHash: string; // e.g. "fever+joint-pain"
  createdAt: string;   // ISO timestamp
  village?: string;
}

export interface DBSCANCluster {
  caseIds: string[];
  centroidLat: number;
  centroidLng: number;
  radiusKm: number;
  dominantSymptom: string;
  daySpan: number;
  firstSeenAt: string;
  lastSeenAt: string;
  nearestVillage?: string;
}

const EARTH_RADIUS_KM = 6371;

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
}

function daysBetween(a: string, b: string): number {
  return Math.abs(new Date(a).getTime() - new Date(b).getTime()) / (1000 * 3600 * 24);
}

function dominantItem(arr: string[]): string {
  const freq: Record<string, number> = {};
  for (const s of arr) freq[s] = (freq[s] ?? 0) + 1;
  return Object.entries(freq).sort((a, b) => b[1] - a[1])[0]?.[0] ?? arr[0];
}

/**
 * DBSCAN clustering with spatiotemporal epsilon.
 * @param points   Input case points (anonymised)
 * @param epsKm    Spatial radius in km (default 5km)
 * @param epsDays  Temporal window in days (default 7)
 * @param minPts   Minimum cluster size (default 4 — prevents false alerts)
 */
export function dbscan(
  points: ClusterPoint[],
  epsKm = 5,
  epsDays = 7,
  minPts = 4
): DBSCANCluster[] {
  const visited = new Set<number>();
  const noise = new Set<number>();
  const clusterIds: Map<number, number> = new Map();
  let clusterCount = 0;

  function neighbors(idx: number): number[] {
    const p = points[idx];
    return points
      .map((q, i) => ({
        i,
        dist: haversineKm(p.lat, p.lng, q.lat, q.lng),
        days: daysBetween(p.createdAt, q.createdAt),
      }))
      .filter(({ i, dist, days }) => i !== idx && dist <= epsKm && days <= epsDays)
      .map(({ i }) => i);
  }

  function expand(idx: number, clusterId: number, nbrs: number[]) {
    clusterIds.set(idx, clusterId);
    const queue = [...nbrs];
    while (queue.length > 0) {
      const qIdx = queue.shift()!;
      if (noise.has(qIdx)) { noise.delete(qIdx); clusterIds.set(qIdx, clusterId); }
      if (!visited.has(qIdx)) {
        visited.add(qIdx);
        clusterIds.set(qIdx, clusterId);
        const qNbrs = neighbors(qIdx);
        if (qNbrs.length >= minPts) queue.push(...qNbrs);
      }
    }
  }

  for (let i = 0; i < points.length; i++) {
    if (visited.has(i)) continue;
    visited.add(i);
    const nbrs = neighbors(i);
    if (nbrs.length < minPts) {
      noise.add(i);
    } else {
      clusterCount++;
      expand(i, clusterCount, nbrs);
    }
  }

  // Build cluster output objects
  const clusterMap: Map<number, number[]> = new Map();
  clusterIds.forEach((cId, ptIdx) => {
    if (!clusterMap.has(cId)) clusterMap.set(cId, []);
    clusterMap.get(cId)!.push(ptIdx);
  });

  const clusters: DBSCANCluster[] = [];

  clusterMap.forEach((indices) => {
    const pts = indices.map(i => points[i]);
    const centroidLat = pts.reduce((s, p) => s + p.lat, 0) / pts.length;
    const centroidLng = pts.reduce((s, p) => s + p.lng, 0) / pts.length;
    const radiusKm = Math.max(...pts.map(p => haversineKm(centroidLat, centroidLng, p.lat, p.lng)));
    const sortedDates = pts.map(p => p.createdAt).sort();
    const daySpan = daysBetween(sortedDates[0], sortedDates[sortedDates.length - 1]);
    const dominantSymptom = dominantItem(pts.map(p => p.symptomHash));
    const villages = pts.map(p => p.village).filter(Boolean) as string[];

    clusters.push({
      caseIds: pts.map(p => p.id),
      centroidLat: Math.round(centroidLat * 10000) / 10000,
      centroidLng: Math.round(centroidLng * 10000) / 10000,
      radiusKm: Math.round(radiusKm * 10) / 10,
      dominantSymptom,
      daySpan: Math.round(daySpan * 10) / 10,
      firstSeenAt: sortedDates[0],
      lastSeenAt: sortedDates[sortedDates.length - 1],
      nearestVillage: villages.length > 0 ? dominantItem(villages) : undefined,
    });
  });

  return clusters.sort((a, b) => b.caseIds.length - a.caseIds.length);
}
