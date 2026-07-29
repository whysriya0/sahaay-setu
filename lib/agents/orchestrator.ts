/**
 * lib/agents/orchestrator.ts
 * ~200 lines of readable pipeline logic. No framework.
 *
 * Emits a stream of StreamEvent objects:
 *   { type: 'turn',  data: ConversationTurn }
 *   { type: 'event', data: AgentEvent }
 *   { type: 'error', data: { message: string } }
 *   { type: 'done' }
 */

import type { AgentEvent, ConversationTurn } from '../types';
import { TriageAgent, TriageAgentError } from './triage';
import { VerificationAgent, VerificationAgentError } from './verification';
import { RoutingAgent, RoutingError } from './routing';
import { FollowupAgent, FollowupAgentError } from './followup';
import { upsertCase } from '../db';
import type { VerificationOutput } from './verification';
import type { TriageOutput } from './triage';

/* ── Types ─────────────────────────────────────────────────────────────── */
export type StreamEvent =
  | { type: 'turn';  data: ConversationTurn }
  | { type: 'event'; data: AgentEvent }
  | { type: 'error'; data: { message: string } }
  | { type: 'done' };

export interface OrchestratorInput {
  caseId:              string;
  patientMessage:      string;
  conversationHistory: ConversationTurn[];
  village?:            string;
  patientMeta?:        { name?: string; age?: number; village?: string };
}

/* ── Orchestrator class ─────────────────────────────────────────────────── */
export class Orchestrator {
  private triage     = new TriageAgent();
  private verify     = new VerificationAgent();
  private router     = new RoutingAgent();
  private followup   = new FollowupAgent();
  private startTime  = Date.now();

  /** Readable timestamp from call start */
  private ts(): string {
    const s = Math.floor((Date.now() - this.startTime) / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  private mkEvent(
    agent: AgentEvent['agent'],
    action: string,
    detail: string | null,
    extras: Partial<AgentEvent> = {}
  ): AgentEvent {
    return { ts: this.ts(), agent, action, detail, delay: 0, ...extras };
  }

  private mkTurn(role: 'ai' | 'patient', hindi: string, english: string): ConversationTurn {
    return { role, hindi, english, delay: 0 };
  }

  /* ── Main process loop ─────────────────────────────────────────────── */
  async *process(input: OrchestratorInput): AsyncGenerator<StreamEvent> {
    const {
      caseId,
      patientMessage,
      conversationHistory,
      village = 'Muzaffarpur',
      patientMeta = {},
    } = input;

    // 1. Add patient turn to history
    const patientTurn = this.mkTurn('patient', patientMessage, patientMessage);
    yield { type: 'turn', data: patientTurn };

    const history: ConversationTurn[] = [...conversationHistory, patientTurn];
    const questionCount = history.filter(t => t.role === 'ai').length;

    // ── Phase 1: Triage ─────────────────────────────────────────────────
    yield { type: 'event', data: this.mkEvent('triage', 'Processing patient message…', null) };

    let triageResult: TriageOutput & { tokenUsage: number; latencyMs: number };
    try {
      triageResult = await this.triage.process(history);
    } catch (err) {
      const msg = err instanceof TriageAgentError ? err.message : 'Triage agent unexpected error';
      yield { type: 'event', data: this.mkEvent('triage', `✗ Error: ${msg}`, 'Agent returned error; graceful degradation.') };
      yield { type: 'error', data: { message: msg } };
      yield { type: 'done' };
      return;
    }

    const triageDetail = `${triageResult.latencyMs}ms · ~${triageResult.tokenUsage} tokens`;

    // If triage asks another question → yield it and return
    if (triageResult.type === 'ask') {
      yield {
        type: 'event',
        data: this.mkEvent('triage', `Question ${questionCount + 1}/6 generated`, triageDetail),
      };
      const aiTurn = this.mkTurn('ai', triageResult.question_hindi, triageResult.question);
      yield { type: 'turn', data: aiTurn };
      yield { type: 'done' };
      return;
    }

    // Assessment received
    const assessment = triageResult;
    yield {
      type: 'event',
      data: this.mkEvent(
        'triage',
        `Assessment complete — urgency: ${assessment.urgency}`,
        `${assessment.condition_hypothesis}\nConfidence: ${assessment.confidence} · ${triageDetail}`
      ),
    };

    // ── Phase 2: Verification ───────────────────────────────────────────
    yield { type: 'event', data: this.mkEvent('verification', 'Cross-examining symptom timeline…', null) };

    let verifyResult: VerificationOutput & { tokenUsage: number; latencyMs: number };
    try {
      verifyResult = await this.verify.process(history, assessment);
    } catch (err) {
      const msg = err instanceof VerificationAgentError ? err.message : 'Verification agent error';
      yield { type: 'event', data: this.mkEvent('verification', `✗ Error: ${msg}`, 'Skipping verification; routing directly.') };
      verifyResult = {
        verified: true, contradictions: [],
        cross_examination_questions: [], confidence_adjustment: 0,
        escalate_to_human: false, tokenUsage: 0, latencyMs: 0,
      };
    }

    const verifyDetail = `${verifyResult.latencyMs}ms · ~${verifyResult.tokenUsage} tokens`;

    // Emit contradiction events
    for (const c of verifyResult.contradictions) {
      yield {
        type: 'event',
        data: this.mkEvent(
          'verification',
          `⚑  CONTRADICTION — ${c.description}`,
          `Claim A: "${c.claim_a}"\nClaim B: "${c.claim_b}" → re-prompting`,
          { isContradiction: true, severity: 'flag' }
        ),
      };
    }

    // Yield cross-examination questions
    for (const q of verifyResult.cross_examination_questions.slice(0, 2)) {
      yield { type: 'turn', data: this.mkTurn('ai', q.question_hindi, q.question) };
    }

    // If there were cross-examination questions, we need the patient to answer before routing
    // The client will POST again with updated history; at that point questionCount will be higher.
    // For now, if questions remain: emit a "waiting for re-answer" event and return.
    if (verifyResult.cross_examination_questions.length > 0 && !verifyResult.escalate_to_human) {
      yield {
        type: 'event',
        data: this.mkEvent('verification', 'Waiting for patient re-answer…', verifyDetail),
      };
      yield { type: 'done' };
      return;
    }

    // Handle escalation
    if (verifyResult.escalate_to_human) {
      yield {
        type: 'event',
        data: this.mkEvent(
          'verification',
          '⚠  Escalated to human review',
          `Contradictions unresolved or urgent case with low confidence · ${verifyDetail}`,
          { isContradiction: true, severity: 'flag' }
        ),
      };
      // Persist flagged case
      upsertCase({
        id:       caseId,
        urgency:  assessment.urgency,
        flagged:  1,
        flag_reason: verifyResult.contradictions.map(c => c.description).join('; ') || 'Urgent + low confidence',
        state:    'complete',
        conversation_history: JSON.stringify(history),
        assessment: JSON.stringify(assessment),
      });
      yield { type: 'done' };
      return;
    }

    yield {
      type: 'event',
      data: this.mkEvent(
        'verification',
        verifyResult.verified ? 'Timeline verified ✓' : 'Minor inconsistencies — proceeding',
        verifyDetail
      ),
    };

    // ── Phase 3: Routing (deterministic) ───────────────────────────────
    yield { type: 'event', data: this.mkEvent('routing', 'Searching PHC database…', `Village: ${village}`) };

    let routingResult;
    try {
      routingResult = this.router.findPHC(village, assessment.urgency);
    } catch (err) {
      const msg = err instanceof RoutingError ? err.message : 'Routing error';
      yield { type: 'event', data: this.mkEvent('routing', `✗ ${msg}`, null) };
      yield { type: 'error', data: { message: msg } };
      yield { type: 'done' };
      return;
    }

    yield {
      type: 'event',
      data: this.mkEvent(
        'routing',
        `Match found → ${routingResult.phc.name}`,
        `Distance: ${routingResult.distanceKm} km · ${routingResult.reason} · ${routingResult.latencyMs}ms`,
        { isPHC: true, phc: routingResult.phc }
      ),
    };

    // ── Phase 4: Follow-up ──────────────────────────────────────────────
    yield { type: 'event', data: this.mkEvent('followup', 'Generating case card + closing message…', null) };

    let followupResult;
    try {
      followupResult = await this.followup.process(
        history, assessment, routingResult, caseId, patientMeta,
        false, undefined,
      );
    } catch (err) {
      const msg = err instanceof FollowupAgentError ? err.message : 'Follow-up agent error';
      yield { type: 'event', data: this.mkEvent('followup', `✗ Error: ${msg}`, 'Case not persisted.') };
      yield { type: 'error', data: { message: msg } };
      yield { type: 'done' };
      return;
    }

    yield {
      type: 'event',
      data: this.mkEvent(
        'followup',
        `ASHA callback scheduled in ${followupResult.callback_hours}h`,
        `Case saved · ${followupResult.latencyMs}ms · ~${followupResult.tokenUsage} tokens`
      ),
    };

    // Emit closing AI turn (spoken in P3)
    yield {
      type: 'turn',
      data: this.mkTurn(
        'ai',
        followupResult.patient_closing_message_hindi,
        followupResult.patient_closing_message
      ),
    };

    yield { type: 'done' };
  }
}
