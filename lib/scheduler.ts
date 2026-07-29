/**
 * lib/scheduler.ts
 * Deterministic follow-up scheduler and escalation watchdog.
 * - Idempotent: uses persisted dispatch markers, not in-memory state.
 * - Restart-safe: reads from SQLite on every tick.
 * - Single FOLLOW_UP_DUE event per case via follow_up_dispatched_at guard.
 * - REVIEW_OVERDUE watchdog fires once per case via review_overdue_at guard.
 */

import {
  getDueCases,
  markFollowUpDispatched,
  getUrgentUnreviewed,
  markReviewOverdue,
  getCaseById,
} from './db';

const TICK_INTERVAL_MS = parseInt(process.env.SCHEDULER_TICK_MS ?? '30000', 10);
const REVIEW_THRESHOLD_HOURS = parseFloat(process.env.REVIEW_OVERDUE_HOURS ?? '4');

let _schedulerHandle: NodeJS.Timeout | null = null;
let _ticking = false;

/**
 * Atomic tick — runs inside a simple mutex so concurrent ticks from
 * different requests cannot produce duplicate dispatches.
 */
async function tick() {
  if (_ticking) return;
  _ticking = true;
  try {
    // 1. Follow-up due cases
    const dueCases = getDueCases();
    for (const c of dueCases) {
      const fresh = getCaseById(c.id);
      if (!fresh || fresh.follow_up_dispatched_at !== null) continue; // Guard: race condition
      markFollowUpDispatched(c.id);
      const scale = parseFloat(process.env.DEMO_TIME_SCALE ?? '1');
      const label = scale > 1 ? ` · demo time (${scale}×)` : '';
      console.log(`[Scheduler] FOLLOW_UP_DUE: ${c.id}${label}`);
    }

    // 2. Escalation watchdog — urgent cases unreviewed past threshold
    const overdue = getUrgentUnreviewed(REVIEW_THRESHOLD_HOURS);
    for (const c of overdue) {
      const fresh = getCaseById(c.id);
      if (!fresh || fresh.review_overdue_at !== null) continue; // Guard: fire once
      markReviewOverdue(c.id);
      console.log(`[Scheduler] REVIEW_OVERDUE: ${c.id} (urgent, unreviewed >${REVIEW_THRESHOLD_HOURS}h)`);
    }
  } catch (err) {
    console.error('[Scheduler] Tick error:', err instanceof Error ? err.message : err);
  } finally {
    _ticking = false;
  }
}

export function startScheduler() {
  if (_schedulerHandle) return;
  tick(); // run immediately on startup to recover after crash
  _schedulerHandle = setInterval(tick, TICK_INTERVAL_MS);
  console.log(`[Scheduler] Started (tick every ${TICK_INTERVAL_MS}ms, review threshold ${REVIEW_THRESHOLD_HOURS}h)`);
}

export function stopScheduler() {
  if (_schedulerHandle) {
    clearInterval(_schedulerHandle);
    _schedulerHandle = null;
  }
}

// Export tick for test use
export { tick };
