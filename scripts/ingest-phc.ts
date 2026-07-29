/**
 * scripts/ingest-phc.ts
 * Idempotent, defensive CSV ingester for Bihar health facilities.
 * Usage: npx tsx scripts/ingest-phc.ts
 */

import fs from 'fs';
import path from 'path';
import getDb from '../lib/db';

const CSV_PATH = path.join(process.cwd(), 'data', 'phc_bihar.csv');

/* ── Centroid Lookups for Bihar Blocks & Districts ─────────────────────── */
const BLOCK_CENTROIDS: Record<string, { lat: number; lng: number }> = {
  'motipur': { lat: 26.0483, lng: 85.3298 },
  'muzaffarpur': { lat: 26.1197, lng: 85.3910 },
  'sakra': { lat: 26.1600, lng: 85.4200 },
  'bochahan': { lat: 26.1800, lng: 85.4600 },
  'kanti': { lat: 26.0800, lng: 85.4500 },
  'aurai': { lat: 26.0400, lng: 85.5100 },
  'sahebganj': { lat: 25.9800, lng: 85.4800 },
  'gaighat': { lat: 26.2200, lng: 85.3300 },
  'sitamarhi': { lat: 26.5900, lng: 85.4900 },
  'darbhanga': { lat: 26.1500, lng: 85.8900 },
  'hajipur': { lat: 25.6900, lng: 85.2100 },
  'vaishali': { lat: 25.7700, lng: 85.2600 },
  'chapra': { lat: 25.7800, lng: 84.7400 },
  'samastipur': { lat: 25.8700, lng: 85.7800 },
  'patna': { lat: 25.5900, lng: 85.1400 },
};

const DISTRICT_CENTROIDS: Record<string, { lat: number; lng: number }> = {
  'muzaffarpur': { lat: 26.12, lng: 85.39 },
  'sitamarhi': { lat: 26.59, lng: 85.49 },
  'darbhanga': { lat: 26.15, lng: 85.89 },
  'vaishali': { lat: 25.70, lng: 85.22 },
  'saran': { lat: 25.80, lng: 84.75 },
  'samastipur': { lat: 25.88, lng: 85.78 },
  'patna': { lat: 25.60, lng: 85.13 },
};

export function ingestPHCCsv(): {
  inserted: number;
  updated: number;
  skipped: number;
  invalid: number;
  exact: number;
  approximate: number;
  csvMissing: boolean;
} {
  const stats = { inserted: 0, updated: 0, skipped: 0, invalid: 0, exact: 0, approximate: 0, csvMissing: false };

  if (!fs.existsSync(CSV_PATH)) {
    console.log('ℹ CSV missing at data/phc_bihar.csv; database unchanged.');
    stats.csvMissing = true;
    return stats;
  }

  const content = fs.readFileSync(CSV_PATH, 'utf-8').trim();
  if (!content) {
    console.log('ℹ CSV at data/phc_bihar.csv is empty; database unchanged.');
    stats.csvMissing = true;
    return stats;
  }

  const lines = content.split(/\r?\n/);
  const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/^["']|["']$/g, ''));
  const rows = lines.slice(1).filter(l => l.trim().length > 0);

  // Column alias map helper
  const findIndex = (...aliases: string[]) => {
    return headers.findIndex(h => aliases.includes(h));
  };

  const nameIdx = findIndex('name', 'facility_name', 'phc_name', 'hospital_name');
  const typeIdx = findIndex('facility_type', 'type', 'category');
  const districtIdx = findIndex('district', 'district_name');
  const blockIdx = findIndex('block', 'block_name', 'tehsil');
  const latIdx = findIndex('latitude', 'lat');
  const lngIdx = findIndex('longitude', 'lng', 'lon', 'long');
  const sourceIdIdx = findIndex('source_id', 'id', 'facility_id');
  const addressIdx = findIndex('address', 'location');

  const db = getDb();

  const insertStmt = db.prepare(`
    INSERT INTO phcs (source_id, name, facility_type, state, district, block, address, lat, lng, location_accuracy, stock, imported_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
  `);

  const updateStmt = db.prepare(`
    UPDATE phcs SET name = ?, facility_type = ?, state = ?, district = ?, block = ?, address = ?, lat = ?, lng = ?, location_accuracy = ?, imported_at = datetime('now')
    WHERE id = ?
  `);

  const transaction = db.transaction(() => {
    for (const r of rows) {
      const cols = r.split(',').map(c => c.trim().replace(/^["']|["']$/g, ''));

      const name = nameIdx !== -1 ? cols[nameIdx] : '';
      if (!name) {
        stats.invalid++;
        continue;
      }

      const sourceId = sourceIdIdx !== -1 ? cols[sourceIdIdx] : undefined;
      const type = typeIdx !== -1 ? cols[typeIdx] : 'Primary Health Centre';
      const district = districtIdx !== -1 ? cols[districtIdx] : 'Muzaffarpur';
      const block = blockIdx !== -1 ? cols[blockIdx] : 'Muzaffarpur';
      const address = addressIdx !== -1 ? cols[addressIdx] : `${block}, ${district}`;

      let rawLat = latIdx !== -1 ? parseFloat(cols[latIdx]) : NaN;
      let rawLng = lngIdx !== -1 ? parseFloat(cols[lngIdx]) : NaN;

      let locationAccuracy: 'exact' | 'block_centroid' | 'district_centroid' | 'unknown' = 'unknown';

      if (!isNaN(rawLat) && !isNaN(rawLng) && rawLat > 20 && rawLat < 30 && rawLng > 80 && rawLng < 90) {
        locationAccuracy = 'exact';
        stats.exact++;
      } else {
        // Fallback to block centroid
        const blockMatch = BLOCK_CENTROIDS[block.toLowerCase()];
        if (blockMatch) {
          rawLat = blockMatch.lat;
          rawLng = blockMatch.lng;
          locationAccuracy = 'block_centroid';
          stats.approximate++;
        } else {
          // Fallback to district centroid
          const distMatch = DISTRICT_CENTROIDS[district.toLowerCase()];
          if (distMatch) {
            rawLat = distMatch.lat;
            rawLng = distMatch.lng;
            locationAccuracy = 'district_centroid';
            stats.approximate++;
          } else {
            stats.invalid++;
            continue;
          }
        }
      }

      // Check existing row
      const existing = sourceId
        ? db.prepare('SELECT id FROM phcs WHERE source_id = ?').get(sourceId) as { id: number } | undefined
        : db.prepare('SELECT id FROM phcs WHERE LOWER(name) = LOWER(?) AND LOWER(block) = LOWER(?)').get(name, block) as { id: number } | undefined;

      const simulatedStock = JSON.stringify([
        { name: 'Paracetamol 500mg (Simulated for demo)', available: true },
        { name: 'ORS Sachets (Simulated for demo)', available: true },
        { name: 'Dengue NS1 Rapid Kit (Simulated for demo)', available: true }
      ]);

      if (existing) {
        updateStmt.run(name, type, 'Bihar', district, block, address, rawLat, rawLng, locationAccuracy, existing.id);
        stats.updated++;
      } else {
        insertStmt.run(sourceId ?? null, name, type, 'Bihar', district, block, address, rawLat, rawLng, locationAccuracy, simulatedStock);
        stats.inserted++;
      }
    }
  });

  transaction();

  console.log('\n📥 Ingestion Report:');
  console.log(`  - Inserted: ${stats.inserted}`);
  console.log(`  - Updated: ${stats.updated}`);
  console.log(`  - Invalid/Skipped: ${stats.invalid}`);
  console.log(`  - Exact Coordinates: ${stats.exact}`);
  console.log(`  - Approximate Coordinates: ${stats.approximate}`);

  return stats;
}

if (require.main === module) {
  ingestPHCCsv();
}
