/**
 * lib/agents/followup.ts
 * Agent 4 — writes the structured case card, drafts the closing message,
 * schedules callback, and persists to SQLite.
 */

import { z } from 'zod';
import type { ConversationTurn } from '../types';
import type { TriageAssessSchema } from './triage';
import type { RoutingResult } from './routing';
import { upsertCase, setFollowUpDue, appendCaseEvent } from '../db';
import { OllamaProvider, LLMMessage } from '../llm/ollama';

/* ── Output schema ─────────────────────────────────────────────────────── */
export const FollowupOutputSchema = z.object({
  case_summary:                  z.string().describe('2–3 sentence clinical summary for the ASHA worker'),
  patient_closing_message:       z.string().describe('Warm, clear closing message in English'),
  patient_closing_message_hindi: z.string().describe('Same message in Hindi (Devanagari)'),
  callback_hours:                z.number().int().describe('Hours until ASHA callback: 12 (urgent) or 48 (others)'),
  follow_up_actions:             z.array(z.string()).min(2).max(4)
    .describe('Specific next steps for the patient'),
  chief_complaint:               z.string().describe('One-sentence chief complaint for the dashboard'),
  chief_complaint_hindi:         z.string().describe('Chief complaint in Hindi'),
});

export type FollowupOutput = z.infer<typeof FollowupOutputSchema>;

/* ── System prompt ─────────────────────────────────────────────────────── */
const SYSTEM = `You write structured case cards for ASHA (accredited social health activist) workers in rural Bihar, India.
Output ONLY valid JSON:
{"case_summary":"...","patient_closing_message":"...","patient_closing_message_hindi":"...in Hindi Devanagari","callback_hours":48,"follow_up_actions":["...","..."],"chief_complaint":"...","chief_complaint_hindi":"..."}

Rules:
- case_summary: 2–3 sentences, clinical but accessible, third-person
- patient_closing_message: warm, simple, direct — tell them exactly what to do next
- callback_hours: 12 if urgency=urgent, else 48
- follow_up_actions: 2–4 specific items (visit PHC, take medicine, call back if X)
- Never include diagnoses; use "consistent with"`;

const provider = new OllamaProvider();

/* ── Agent class ───────────────────────────────────────────────────────── */
export class FollowupAgent {
  async process(
    history: ConversationTurn[],
    assessment: z.infer<typeof TriageAssessSchema>,
    routing: RoutingResult,
    caseId: string,
    patientMeta: { name?: string; village?: string; age?: number } = {},
    flagged: boolean = false,
    flagReason?: string,
  ): Promise<FollowupOutput & { tokenUsage: number; latencyMs: number }> {
    const transcript = history
      .map(t => `${t.role === 'patient' ? 'Patient' : 'AI'}: ${t.english || t.hindi}`)
      .join('\n');

    const userPrompt = `
TRANSCRIPT:
${transcript}

ASSESSMENT: urgency=${assessment.urgency}, condition=${assessment.condition_hypothesis}
RED FLAGS: ${assessment.red_flags.join(', ') || 'none'}
ROUTED TO: ${routing.phc.name} (${routing.distanceKm} km)
FLAGGED: ${flagged}
PATIENT: ${patientMeta.name ?? 'unknown'}, village: ${patientMeta.village ?? 'unknown'}, age: ${patientMeta.age ?? 'unknown'}
`.trim();

    try {
      const res = await provider.generate<FollowupOutput>({
        systemPrompt: SYSTEM,
        messages: [{ role: 'user', content: userPrompt }],
        schema: FollowupOutputSchema,
        temperature: 0.2, // Higher temp as requested
      });

      if (!res.parsed) {
        throw new Error('Failed to parse output');
      }

      const result = res.parsed;

      const totalTokens = res.promptTokens !== undefined && res.completionTokens !== undefined
        ? (res.promptTokens + res.completionTokens)
        : null;

      // Persist to SQLite
      const now = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }) + ' IST';
      upsertCase({
        id:                 caseId,
        patient_name:       patientMeta.name ?? 'Unknown',
        village:            patientMeta.village ?? 'Unknown',
        district:           'Muzaffarpur',
        age:                patientMeta.age ?? 0,
        urgency:            assessment.urgency,
        chief_complaint:    result.chief_complaint,
        chief_complaint_hi: result.chief_complaint_hindi,
        phc_name:           routing.phc.name,
        phc_distance:       `${routing.distanceKm} km`,
        callback_hours:     result.callback_hours,
        flagged:            flagged ? 1 : 0,
        flag_reason:        flagReason ?? null,
        case_summary:       result.case_summary,
        symptoms:           assessment.red_flags.join(', '),
        call_time:          now,
        state:              'complete',
        conversation_history: JSON.stringify(history),
        assessment:         JSON.stringify(assessment),
        total_tokens:       totalTokens ?? undefined,
        total_latency_ms:   res.latencyMs,
      });

      // Schedule follow-up callback (time-scaled under DEMO_TIME_SCALE)
      setFollowUpDue(caseId, result.callback_hours);
      appendCaseEvent(caseId, 'CASE_COMPLETE', {
        phc: routing.phc.name, urgency: assessment.urgency,
        callbackHours: result.callback_hours,
        totalTokens: totalTokens ?? 'Not measured',
        latencyMs: res.latencyMs,
      });

      return { 
        ...result, 
        tokenUsage: res.completionTokens ?? 0, 
        latencyMs: res.latencyMs 
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new FollowupAgentError(`Follow-up LLM call failed: ${msg}`);
    }
  }
}

export class FollowupAgentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FollowupAgentError';
  }
}
