/**
 * scripts/smoke-test.ts
 * Runs the contradictory case 10 times to validate JSON reliability, latency, and peak RAM.
 */

import { Orchestrator } from '../lib/agents/orchestrator';
import type { ConversationTurn } from '../lib/types';
import { getDb } from '../lib/db';
import { warmupOllama } from '../lib/llm/warmup';

const SCENARIO = {
  name: 'Contradictory Case (The Wow Moment)',
  meta: { name: 'Sunita', village: 'Gaighat', age: 28 },
  inputs: [
    'Mujhe kal se bahut tez bukhar hai aur badan dard hai.',
    'Haath par lal daane bhi nikal aaye hain pichle 4 din se.', 
    'Nahi, bukhar bhi 4 din se hi hai actually.',
  ],
};

async function run() {
  console.log('🩺 Ollama Native Smoke Test (10 Iterations)');
  console.log('============================================');
  
  getDb();
  await warmupOllama();

  const runs = 10;
  let successCount = 0;
  const latencies: number[] = [];
  let peakRss = 0;

  for (let iter = 1; iter <= runs; iter++) {
    console.log(`\n▶ Iteration ${iter}/${runs}...`);
    const t0 = Date.now();
    let iterSuccess = true;
    const orchestrator = new Orchestrator();
    
    const history: ConversationTurn[] = [
      { role: 'ai', hindi: 'नमस्ते, क्या तकलीफ है?', english: 'Hello, what is the problem?', delay: 0 },
    ];
    let caseId = `SMOKE-${Date.now().toString().slice(-4)}`;

    for (const input of SCENARIO.inputs) {
      const stream = orchestrator.process({
        caseId,
        patientMessage: input,
        conversationHistory: history,
        village: SCENARIO.meta.village,
        patientMeta: SCENARIO.meta,
      });

      for await (const ev of stream) {
        if (ev.type === 'error') {
          console.error(`  [ERROR] ${ev.data.message}`);
          iterSuccess = false;
        }
        if (ev.type === 'turn' && ev.data.role === 'ai') {
          history.push(ev.data);
        }
      }
    }

    const tEnd = Date.now();
    latencies.push(tEnd - t0);
    if (iterSuccess) successCount++;

    const mem = process.memoryUsage();
    if (mem.rss > peakRss) peakRss = mem.rss;

    console.log(`  ↳ Status: ${iterSuccess ? '✅ Pass' : '❌ Fail'} (${tEnd - t0}ms)`);
  }

  console.log('\n\n📊 SMOKE TEST RESULTS');
  console.log('============================================');
  console.log(`JSON Validation Success: ${successCount}/${runs} (${(successCount/runs)*100}%)`);
  
  if (latencies.length > 0) {
    const avg = latencies.reduce((a, b) => a + b, 0) / latencies.length;
    console.log(`Total Case Latency (Cold): ${latencies[0]}ms`);
    if (latencies.length > 1) {
      console.log(`Total Case Latency (Warmed Avg): ${Math.round((latencies.reduce((a, b) => a + b, 0) - latencies[0]) / (latencies.length - 1))}ms`);
    }
  }
  
  console.log(`Peak RAM (RSS): ${Math.round(peakRss / 1024 / 1024)} MB`);
  process.exit(successCount === runs ? 0 : 1);
}

run().catch(console.error);
