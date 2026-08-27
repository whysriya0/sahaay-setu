/**
 * app/api/clusters/route.ts
 * GET /api/clusters — returns active ClusterAlert[] for the ASHA dashboard.
 * Privacy: only anonymised symptom-counts + village centroids. No PII.
 */
import { runClusterRadar } from "@/lib/clustering/clusterRadar";
export const runtime = "nodejs";

export async function GET() {
  try {
    const alerts = runClusterRadar();
    return Response.json({ clusters: alerts, count: alerts.length });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Cluster radar error";
    return Response.json({ clusters: [], count: 0, error: msg });
  }
}
