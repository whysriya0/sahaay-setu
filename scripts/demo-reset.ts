/**
 * scripts/demo-reset.ts
 * One-command idempotent demo reset:
 * - Deletes ONLY demo-seeded cases (is_demo_seed = 1)
 * - Never touches imported PHC data or real cases
 * - Seeds a deterministic set spanning all urgency levels
 * - Prints real counts of what was seeded
 *
 * Usage: npx tsx scripts/demo-reset.ts
 */

import getDb, { setFollowUpDue, appendCaseEvent } from '../lib/db';

const NOW = new Date();
const t = (offsetMins: number) => {
  const d = new Date(NOW.getTime() - offsetMins * 60 * 1000);
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }) + ' IST';
};

// One case per urgency level + escalated + follow-up-due
const DEMO_CASES = [
  {
    id: 'DEMO-2024-0001',
    patient_name: 'Priya Singh', village: 'Motipur', district: 'Muzaffarpur', age: 28,
    urgency: 'urgent', chief_complaint: 'High fever 4 days + petechial rash — dengue suspect',
    chief_complaint_hi: '4 दिन से तेज़ बुखार, हाथों पर दाने — डेंगू संभव',
    phc_name: 'PHC Motipur', phc_distance: '1.9 km', callback_hours: 4, flagged: 0, flag_reason: null,
    case_summary: 'Female, 28. Fever >102°F for 4 days, petechial rash. Dengue NS1 kit recommended. Seeded demo case.',
    symptoms: 'Fever >102°F, bilateral arm rash, severe body ache',
    duration: '4 days', call_time: t(47), state: 'complete', is_demo_seed: 1,
    trace_excerpt: JSON.stringify([
      { text: '0:01 [Triage] Chief complaint: fever + rash' },
      { text: '0:12 [Verification] Timeline consistent ✓' },
      { text: '0:16 [Routing] PHC Motipur — NS1 kit available' },
      { text: '0:19 [Follow-up] ASHA callback in 4h' },
    ]),
  },
  {
    id: 'DEMO-2024-0002',
    patient_name: 'Sunita Devi', village: 'Gaighat', district: 'Muzaffarpur', age: 34,
    urgency: 'urgent', chief_complaint: 'Chest pain + breathlessness — CONTRADICTION flagged',
    chief_complaint_hi: 'सीने में दर्द, साँस लेने में तकलीफ़ — CONTRADICTION',
    phc_name: 'PHC Muzaffarpur Urban', phc_distance: '2.1 km', callback_hours: 1,
    flagged: 1, flag_reason: 'Contradiction: "since this morning" vs "3 days on and off" — verification re-asked',
    case_summary: 'Female, 34. Chest pain 7/10, breathlessness. Timeline conflict — human review required. Seeded demo case.',
    symptoms: 'Chest pain 7/10, breathlessness on exertion, mild sweating',
    duration: 'Unclear', call_time: t(120), state: 'complete', is_demo_seed: 1,
    trace_excerpt: JSON.stringify([
      { text: '0:02 [Triage] Chief complaint: chest pain' },
      { text: '0:09 [Verification] ⚑ CONTRADICTION detected', isFlag: true },
      { text: '0:11 [Verification] "this morning" vs "3 days" — re-prompted', isFlag: true },
      { text: '0:16 [Verification] Unresolved — flagged for human review', isFlag: true },
    ]),
  },
  {
    id: 'DEMO-2024-0003',
    patient_name: 'Mohammed Arif', village: 'Sakra', district: 'Muzaffarpur', age: 23,
    urgency: 'moderate', chief_complaint: 'Fever + joint pain 5 days',
    chief_complaint_hi: '5 दिन से बुखार और जोड़ों में दर्द',
    phc_name: 'PHC Sakra', phc_distance: '3.4 km', callback_hours: 48, flagged: 0, flag_reason: null,
    case_summary: 'Male, 23. Fever 100–102°F for 5 days, joint pain. Chikungunya differential. Seeded demo case.',
    symptoms: 'Fever 100–102°F, bilateral joint pain, headache',
    duration: '5 days', call_time: t(180), state: 'complete', is_demo_seed: 1,
    trace_excerpt: JSON.stringify([
      { text: '0:02 [Triage] Chief complaint: fever + joint pain' },
      { text: '0:13 [Verification] Timeline consistent ✓' },
      { text: '0:17 [Routing] PHC Sakra — paracetamol in stock' },
    ]),
  },
  {
    id: 'DEMO-2024-0004',
    patient_name: 'Birju Yadav', village: 'Sahebganj', district: 'Muzaffarpur', age: 62,
    urgency: 'routine', chief_complaint: 'Bilateral knee pain + stiffness',
    chief_complaint_hi: 'घुटनों में दर्द, सुबह अकड़न',
    phc_name: 'PHC Sahebganj', phc_distance: '6.3 km', callback_hours: 72, flagged: 0, flag_reason: null,
    case_summary: 'Male, 62. Chronic bilateral knee pain. Osteoarthritis likely. Seeded demo case.',
    symptoms: 'Bilateral knee pain, lumbar stiffness',
    duration: 'Chronic, 2 weeks worsening', call_time: t(300), state: 'complete', is_demo_seed: 1,
    trace_excerpt: JSON.stringify([
      { text: '0:01 [Triage] MSK protocol activated' },
      { text: '0:11 [Verification] Timeline consistent ✓' },
      { text: '0:14 [Routing] PHC Sahebganj — physio available' },
    ]),
  },
  {
    // Follow-up due case: dispatched=null so scheduler will fire immediately
    id: 'DEMO-2024-0005',
    patient_name: 'Lakshmi Sharma', village: 'Aurai', district: 'Muzaffarpur', age: 41,
    urgency: 'moderate', chief_complaint: 'Vomiting + diarrhoea — follow-up due',
    chief_complaint_hi: 'उल्टी और दस्त — follow-up देय',
    phc_name: 'PHC Aurai', phc_distance: '2.8 km', callback_hours: 0, flagged: 0, flag_reason: null,
    case_summary: 'Female, 41. Acute gastroenteritis. Follow-up callback due. Seeded demo case.',
    symptoms: 'Vomiting 4–5×/day, loose stools',
    duration: '2 days', call_time: t(200), state: 'complete', is_demo_seed: 1,
    // Set due in the past so scheduler picks it up immediately
    follow_up_due_at: new Date(Date.now() - 60000).toISOString(),
    trace_excerpt: JSON.stringify([
      { text: '0:02 [Triage] GI protocol activated' },
      { text: '0:13 [Routing] PHC Aurai — ORS in stock' },
      { text: '0:15 [Follow-up] Callback due (demo: already elapsed)' },
    ]),
  },
  {
    // Escalated case: multiple failed follow-ups
    id: 'DEMO-2024-0006',
    patient_name: 'Ramu Prasad', village: 'Kanti', district: 'Muzaffarpur', age: 57,
    urgency: 'moderate', chief_complaint: 'TB suspect — escalated after no-response',
    chief_complaint_hi: 'TB संदिग्ध — escalation',
    phc_name: 'PHC Kanti', phc_distance: '5.2 km', callback_hours: 24,
    flagged: 1, flag_reason: 'Follow-up escalation: no improvement after 2 attempts.',
    case_summary: 'Male, 57. Productive cough, weight loss. Follow-up escalated to ASHA. Seeded demo case.',
    symptoms: 'Productive cough 3+ weeks, weight loss ~4kg',
    duration: '3 weeks', call_time: t(400), state: 'escalated', is_demo_seed: 1,
    follow_up_attempts: 2, follow_up_outcome: 'unreachable',
    trace_excerpt: JSON.stringify([
      { text: '0:02 [Triage] Chief complaint: chronic cough + weight loss' },
      { text: '0:17 [Routing] PHC Kanti — TB screening available' },
      { text: '─── FOLLOW_UP attempt 1: no response' },
      { text: '─── FOLLOW_UP attempt 2: no response → escalated', isFlag: true },
    ]),
  },
];

function runReset() {
  const db = getDb();
  console.log('\n🔄 Sahaay-Setu Demo Reset\n========================');

  // Delete demo-seeded cases only
  const deleted = db.prepare('DELETE FROM cases WHERE is_demo_seed = 1').run();
  const deletedEvents = db.prepare("DELETE FROM case_events WHERE case_id LIKE 'DEMO-%'").run();

  console.log(`  Removed ${deleted.changes} demo case(s) and ${deletedEvents.changes} audit event(s).`);

  // Insert idempotent seed
  const insertStmt = db.prepare(`
    INSERT OR REPLACE INTO cases (
      id, patient_name, village, district, age, urgency,
      chief_complaint, chief_complaint_hi, phc_name, phc_distance,
      callback_hours, flagged, flag_reason, case_summary, symptoms,
      duration, call_time, trace_excerpt, state, is_demo_seed,
      follow_up_due_at, follow_up_dispatched_at, follow_up_attempts, follow_up_outcome
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?
    )
  `);

  const tx = db.transaction(() => {
    for (const c of DEMO_CASES) {
      insertStmt.run(
        c.id, c.patient_name, c.village, c.district, c.age, c.urgency,
        c.chief_complaint, c.chief_complaint_hi, c.phc_name, c.phc_distance,
        c.callback_hours, c.flagged, c.flag_reason ?? null,
        c.case_summary, c.symptoms, c.duration, c.call_time,
        c.trace_excerpt, c.state, c.is_demo_seed,
        (c as any).follow_up_due_at ?? null,
        null, // follow_up_dispatched_at — reset to null
        (c as any).follow_up_attempts ?? 0,
        (c as any).follow_up_outcome ?? null,
      );
    }
  });
  tx();

  const counts = {
    total: DEMO_CASES.length,
    urgent: DEMO_CASES.filter(c => c.urgency === 'urgent').length,
    moderate: DEMO_CASES.filter(c => c.urgency === 'moderate').length,
    routine: DEMO_CASES.filter(c => c.urgency === 'routine').length,
    flagged: DEMO_CASES.filter(c => c.flagged).length,
    escalated: DEMO_CASES.filter(c => c.state === 'escalated').length,
    followUpDue: DEMO_CASES.filter(c => (c as any).follow_up_due_at).length,
  };

  console.log(`\n✅ Seeded ${counts.total} demo cases (labeled "Seeded demo case" in UI):`);
  console.log(`   • Urgent:       ${counts.urgent}`);
  console.log(`   • Moderate:     ${counts.moderate}`);
  console.log(`   • Routine:      ${counts.routine}`);
  console.log(`   • Flagged:      ${counts.flagged}`);
  console.log(`   • Escalated:    ${counts.escalated}`);
  console.log(`   • Follow-up due:${counts.followUpDue}`);
  console.log(`\nPHC facility data was NOT touched.`);
  console.log(`Run with: npx tsx scripts/demo-reset.ts\n`);
}

runReset();
