/**
 * scripts/simulate-case.ts
 * Headless CLI verification script for the Multi-Agent Engine.
 * Runs 3 canned patient profiles through the pipeline.
 * Usage: npx tsx scripts/simulate-case.ts
 */

import { Orchestrator, StreamEvent } from '../lib/agents/orchestrator';
import type { ConversationTurn } from '../lib/types';
import { getDb } from '../lib/db';


/* ── Canned Patients ───────────────────────────────────────────────────── */
const SCENARIOS = [
  {
    name: 'Clean Case (Routine GI)',
    meta: { name: 'Rahul', village: 'Motipur', age: 34 },
    inputs: [
      'Mujhe kal se ulti aur dast ho rahe hain.',
      'Haan, pet mein thoda dard bhi hai. Bukhar nahi hai.',
      'Main din mein 4-5 baar bathroom gaya hoon.',
    ],
  },
  {
    name: 'Contradictory Case (The Wow Moment)',
    meta: { name: 'Sunita', village: 'Gaighat', age: 28 },
    inputs: [
      'Mujhe kal se bahut tez bukhar hai aur badan dard hai.',
      'Haath par lal daane bhi nikal aaye hain pichle 4 din se.', // Contradiction: fever since yesterday vs rash for 4 days
      'Nahi, bukhar bhi 4 din se hi hai actually.', // Re-answer after flag
    ],
  },
  {
    name: 'Urgent Escalation Case',
    meta: { name: 'Ramesh', village: 'Sakra', age: 55 },
    inputs: [
      'Seene mein bahut dard hai aur saans lene mein takleef ho rahi hai.', // Red flag
      'Dard subah se hai. Paseena bhi aa raha hai.', // Escalates due to urgency + low confidence of simple diagnosis
    ],
  },
];

/* ── Runner ────────────────────────────────────────────────────────────── */
async function run() {
  console.log('🩺 Sahaay-Setu Headless Simulation');
  console.log('==================================');
  
  // Init DB
  getDb();

  for (const scenario of SCENARIOS) {
    console.log(`\n\n▶ RUNNING SCENARIO: ${scenario.name}`);
    console.log('--------------------------------------------------');

    const orchestrator = new Orchestrator();
    const history: ConversationTurn[] = [
      { role: 'ai', hindi: 'नमस्ते, क्या तकलीफ है?', english: 'Hello, what is the problem?', delay: 0 },
    ];
    let caseId = `SIM-${Date.now().toString().slice(-4)}`;

    for (let i = 0; i < scenario.inputs.length; i++) {
      const input = scenario.inputs[i];
      console.log(`\n👤 PATIENT: ${input}`);

      const stream = orchestrator.process({
        caseId,
        patientMessage: input,
        conversationHistory: history,
        village: scenario.meta.village,
        patientMeta: scenario.meta,
      });

      let aiResponse = '';

      for await (const ev of stream) {
        if (ev.type === 'event') {
          const e = ev.data;
          const prefix = e.isContradiction ? '⚑ ' : '● ';
          console.log(`  ${prefix}[${e.agent.toUpperCase()}] ${e.action}`);
          if (e.detail) {
            console.log(`    ↳ ${e.detail.replace(/\n/g, '\n      ')}`);
          }
        }
        if (ev.type === 'turn' && ev.data.role === 'ai') {
          history.push(ev.data); // Update history for next loop
          aiResponse = ev.data.english;
        }
        if (ev.type === 'error') {
          console.error(`  [ERROR] ${ev.data.message}`);
        }
      }

      if (aiResponse) {
        console.log(`\n🤖 AI: ${aiResponse}`);
      }
    }
  }

  console.log('\n\n✅ Simulations complete.');
  process.exit(0);
}

run().catch(console.error);
