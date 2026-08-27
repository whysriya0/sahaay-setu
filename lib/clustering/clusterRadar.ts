/**
 * lib/clustering/clusterRadar.ts
 * Queries the case database, runs DBSCAN, stores cluster results,
 * and returns structured ClusterAlert[] for the ASHA dashboard and triage pipeline.
 *
 * Privacy: only symptom-category + village centroid coordinates flow into clustering.
 * No patient names, phone numbers, or verbatim transcripts leave the case record.
 */

import { getDb, getActiveClusters, upsertCluster } from '../db';
import { dbscan } from './dbscan';
import type { ClusterPoint } from './dbscan';
import type { ClusterAlert } from '../types';

const CLUSTER_EPS_KM = 5;
const CLUSTER_EPS_DAYS = 7;
const CLUSTER_MIN_PTS = parseInt(process.env.CLUSTER_MIN_PTS ?? '4', 10);

function densityLabel(count: number): 'emerging' | 'active' | 'critical' {
  if (count >= 10) return 'critical';
  if (count >= 6) return 'active';
  return 'emerging';
}

/** Symptom hash: derive a short canonical tag from chief_complaint text */
function symptomHash(complaint: string): string {
  const lc = complaint.toLowerCase();
  if (lc.includes('dengue') || (lc.includes('fever') && lc.includes('rash'))) return 'fever+rash (dengue-pattern)';
  if (lc.includes('fever') && (lc.includes('joint') || lc.includes('muscle'))) return 'fever+joint-pain';
  if (lc.includes('fever') && lc.includes('cough')) return 'fever+cough';
  if (lc.includes('diarrhea') || lc.includes('loose stool') || lc.includes('ors')) return 'diarrhea+dehydration';
  if (lc.includes('fever')) return 'fever';
  if (lc.includes('cough') || lc.includes('breathless') || lc.includes('tb')) return 'respiratory';
  return 'other';
}

/**
 * Run the full cluster radar pipeline:
 * 1. Query last 7 days of cases with location data
 * 2. Run DBSCAN
 * 3. Persist to clusters table
 * 4. Return ClusterAlert[]
 */
export function runClusterRadar(): ClusterAlert[] {
  if (process.env.CLUSTER_RADAR !== 'true') {
    return getActiveClusters();
  }

  const db = getDb();
  const cutoff = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();

  // Pull anonymised data only — no names or phone numbers
  const rows = db.prepare(`
    SELECT id, village, district, lat, lng, chief_complaint, created_at
    FROM cases
    LEFT JOIN phcs ON phcs.name = cases.phc_name
    WHERE cases.created_at >= ?
      AND lat IS NOT NULL AND lng IS NOT NULL
    GROUP BY cases.id
    ORDER BY cases.created_at DESC
  `).all(cutoff) as Array<{
    id: string;
    village: string;
    district: string;
    lat: number;
    lng: number;
    chief_complaint: string;
    created_at: string;
  }>;

  if (rows.length < CLUSTER_MIN_PTS) return getActiveClusters();

  const points: ClusterPoint[] = rows.map(r => ({
    id: r.id,
    lat: r.lat,
    lng: r.lng,
    symptomHash: symptomHash(r.chief_complaint ?? ''),
    createdAt: r.created_at,
    village: r.village,
  }));

  const clusters = dbscan(points, CLUSTER_EPS_KM, CLUSTER_EPS_DAYS, CLUSTER_MIN_PTS);

  // Persist to DB and build ClusterAlert array
  const alerts: ClusterAlert[] = clusters.map((c, idx) => {
    const clusterId = `CLU-${Date.now()}-${idx}`;
    const alert: ClusterAlert = {
      clusterId,
      centroidLat: c.centroidLat,
      centroidLng: c.centroidLng,
      radiusKm: c.radiusKm,
      caseCount: c.caseIds.length,
      dominantSymptom: c.dominantSymptom,
      daySpan: c.daySpan,
      density: densityLabel(c.caseIds.length),
      firstSeenAt: c.firstSeenAt,
      nearestVillage: c.nearestVillage,
    };
    upsertCluster(alert, c.caseIds);
    return alert;
  });

  return alerts;
}

/**
 * Check if a patient location falls within any active cluster.
 * Returns the matching cluster (with highest density) or null.
 */
export function findClusterForPatient(
  patientLat: number,
  patientLng: number,
  symptomTag: string
): ClusterAlert | null {
  const EARTH_RADIUS_KM = 6371;
  const clusters = getActiveClusters();

  const matches = clusters.filter(c => {
    const dLat = ((c.centroidLat - patientLat) * Math.PI) / 180;
    const dLng = ((c.centroidLng - patientLng) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((patientLat * Math.PI) / 180) *
      Math.cos((c.centroidLat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
    const dist = 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
    const symptomMatch = c.dominantSymptom.includes(symptomTag.split('+')[0]) ||
      symptomTag.includes(c.dominantSymptom.split('+')[0]);
    return dist <= c.radiusKm + 3 && symptomMatch;
  });

  if (matches.length === 0) return null;
  const order = { critical: 3, active: 2, emerging: 1 };
  return matches.sort((a, b) => order[b.density] - order[a.density])[0];
}
