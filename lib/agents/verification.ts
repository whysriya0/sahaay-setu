/**
 * lib/agents/verification.ts
 * Agent 2 — cross-examines the transcript for contradictions.
 * Emits flag events with severity:"flag" so UI renders them in terracotta.
 */

import { z } from 'zod';
import type { ConversationTurn } from '../types';
import type { TriageAssessSchema } from './triage';
import { OllamaProvider, LLMMessage } from '../llm/ollama';

/* ── Output schema ─────────────────────────────────────────────────────── */
export const ContradictionSchema = z.object({
  claim_a:     z.string().describe('First claim made by patient'),
  claim_b:     z.string().describe('Contradicting claim made later'),
  description: z.string().describe('Short plain-English description of the conflict'),
  severity:    z.enum(['minor', 'major']).default('major'),
});

export const VerificationOutputSchema = z.object({
  verified: z.boolean()
    .describe('True if no significant contradictions remain'),
  contradictions: z.array(ContradictionSchema)
    .describe('List of detected contradictions (empty if none)'),
  cross_examination_questions: z.array(z.object({
    question:       z.string(),
    question_hindi: z.string(),
  })).max(2).describe('Up to 2 follow-up questions targeting the weakest claims'),
  confidence_adjustment: z.number().min(-0.3).max(0.1)
    .describe('Adjustment to apply to triage confidence score'),
  escalate_to_human: z.boolean()
    .describe('True if contradictions are unresolvable OR urgent case with confidence<0.6'),
});

export type VerificationOutput = z.infer<typeof VerificationOutputSchema>;

/* ── System prompt ─────────────────────────────────────────────────────── */
const SYSTEM = `You are a medical contradiction detector reviewing a patient triage conversation.
Look for: timeline inconsistencies (onset dates that don't match), symptoms affirmed then denied, implausible severity changes, inconsistent history (e.g. smoking, prior illness).

Output ONLY valid JSON:
{"verified":bool,"contradictions":[{"claim_a":"...","claim_b":"...","description":"...","severity":"minor|major"}],"cross_examination_questions":[{"question":"...","question_hindi":"..."}],"confidence_adjustment":-0.3,"escalate_to_human":bool}

Rules:
- Maximum 2 cross_examination_questions
- escalate_to_human=true if: major contradiction AND unresolved, OR urgency is urgent with adjusted confidence<0.6
- If no contradictions: verified=true, empty arrays, confidence_adjustment=0, escalate_to_human=false`;

const provider = new OllamaProvider();

/* ── Agent class ───────────────────────────────────────────────────────── */
export class VerificationAgent {
  async process(
    history: ConversationTurn[],
    assessment: z.infer<typeof TriageAssessSchema>,
  ): Promise<VerificationOutput & { tokenUsage: number; latencyMs: number }> {
    const transcript = history
      .map(t => `${t.role === 'patient' ? 'Patient' : 'AI'}: ${t.english || t.hindi}`)
      .join('\n');

    const userPrompt = `
TRANSCRIPT:
${transcript}

TRIAGE ASSESSMENT:
urgency=${assessment.urgency}, confidence=${assessment.confidence}
condition_hypothesis=${assessment.condition_hypothesis}
red_flags=${assessment.red_flags.join(', ')}

Please verify the transcript for contradictions.`.trim();

    try {
      const res = await provider.generate<VerificationOutput>({
        systemPrompt: SYSTEM,
        messages: [{ role: 'user', content: userPrompt }],
        schema: VerificationOutputSchema,
        temperature: 0.1,
      });

      if (!res.parsed) {
        throw new Error('Failed to parse output');
      }

      const result = res.parsed;

      // Safety override: if triage urgency is urgent and confidence low, escalate
      if (assessment.urgency === 'urgent' && assessment.confidence + result.confidence_adjustment < 0.6) {
        result.escalate_to_human = true;
      }

      return { 
        ...result, 
        tokenUsage: res.completionTokens ?? 0, 
        latencyMs: res.latencyMs 
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new VerificationAgentError(`Verification LLM call failed: ${msg}`);
    }
  }
}

export class VerificationAgentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VerificationAgentError';
  }
}
