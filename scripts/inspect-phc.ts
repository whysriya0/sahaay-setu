/**
 * scripts/inspect-phc.ts
 * Defensive CSV inspector for Bihar health facility data.
 * Usage: npx tsx scripts/inspect-phc.ts
 */

import fs from 'fs';
import path from 'path';

const CSV_PATH = path.join(process.cwd(), 'data', 'phc_bihar.csv');

function inspect() {
  console.log('🔍 Inspection: Health Facility CSV');
  console.log('==================================');

  if (!fs.existsSync(CSV_PATH)) {
    console.log(`ℹ CSV missing at data/phc_bihar.csv; database unchanged.`);
    console.log(`Please place the input CSV at ${CSV_PATH} when available.`);
    process.exit(0);
  }

  const content = fs.readFileSync(CSV_PATH, 'utf-8').trim();
  if (!content) {
    console.log(`ℹ CSV at data/phc_bihar.csv is empty; database unchanged.`);
    process.exit(0);
  }

  const lines = content.split(/\r?\n/);
  const headers = lines[0].split(',').map(h => h.trim().replace(/^["']|["']$/g, ''));
  const rows = lines.slice(1).filter(l => l.trim().length > 0);

  console.log(`Row count: ${rows.length}`);
  console.log(`Headers (${headers.length}):`, headers.join(', '));

  // Field null rates
  const nullCounts: Record<string, number> = {};
  headers.forEach(h => { nullCounts[h] = 0; });

  rows.forEach(r => {
    const cols = r.split(',').map(c => c.trim().replace(/^["']|["']$/g, ''));
    headers.forEach((h, idx) => {
      if (!cols[idx] || cols[idx].length === 0) {
        nullCounts[h]++;
      }
    });
  });

  console.log('\nNull Rates:');
  headers.forEach(h => {
    const pct = ((nullCounts[h] / rows.length) * 100).toFixed(1);
    console.log(`  - ${h}: ${nullCounts[h]}/${rows.length} missing (${pct}%)`);
  });

  console.log('\nSample redacted row (first row):');
  if (rows.length > 0) {
    const sampleCols = rows[0].split(',').map(c => c.trim().replace(/^["']|["']$/g, ''));
    headers.forEach((h, idx) => {
      const val = sampleCols[idx] || '';
      const redacted = val.length > 3 ? val.substring(0, 3) + '***' : val;
      console.log(`  ${h}: ${redacted}`);
    });
  }
}

inspect();
