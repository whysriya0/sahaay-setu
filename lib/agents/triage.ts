/**
 * lib/agents/triage.ts
 * Agent 1 — conducts the symptom interview.
 * Gemini 2.5 Flash · temperature 0.2 · Zod-validated output · max 6 questions.
 */

import { z } from 'zod';
import type { ConversationTurn } from '../types';
import { OllamaProvider, LLMMessage } from '../llm/ollama';

/* ── Output schemas ────────────────────────────────────────────────────── */
export const TriageAskSchema = z.object({
  type: z.literal('ask'),
  question:       z.string().describe('The follow-up question in English'),
  question_hindi: z.string().describe('Same question in Hindi (Devanagari script)'),
});

export const TriageAssessSchema = z.object({
  type:                z.literal('assess'),
  urgency:             z.enum(['routine', 'moderate', 'urgent']),
  condition_hypothesis: z.string()
    .describe('Always phrased as "consistent with X — requires clinical confirmation"'),
  red_flags:    z.array(z.string()).describe('Clinical red flags observed'),
  confidence:   z.number().min(0).max(1),
  question_count: z.number().int().min(0),
  token_usage:  z.number().int().optional(),
});

export const TriageOutputSchema = z.union([TriageAskSchema, TriageAssessSchema]);
export type TriageOutput = z.infer<typeof TriageOutputSchema>;

/* ── System prompt (<200 tokens) ──────────────────────────────────────── */
const SYSTEM = `You are a rural health triage assistant for India. Conduct a focused symptom interview for fever-family illness: dengue, malaria, typhoid, viral fever. Maximum 6 questions total across the conversation.

Output ONLY valid JSON — no prose, no markdown fences.

For a question: {"type":"ask","question":"<english>","question_hindi":"<hindi in Devanagari>"}
For final assessment after enough info: {"type":"assess","urgency":"routine|moderate|urgent","condition_hypothesis":"consistent with X — requires clinical confirmation","red_flags":["<flag>"],"confidence":0.0,"question_count":<int>}

Rules:
- Never diagnose. condition_hypothesis always starts with "consistent with"
- urgency=urgent if: bleeding, severe headache, confusion, cold extremities, severe dehydration, chest pain
- Ask one question at a time
- After 5–6 questions OR clear clinical picture, output assess`;

const provider = new OllamaProvider();

/* ── Agent class ───────────────────────────────────────────────────────── */
export class TriageAgent {
  async process(
    history: ConversationTurn[]
  ): Promise<TriageOutput & { tokenUsage: number; latencyMs: number }> {
    const messages: LLMMessage[] = history.map(turn => ({
      role: (turn.role === 'ai' ? 'assistant' : 'user') as 'assistant' | 'user',
      content: turn.english || turn.hindi,
    }));

    try {
      const res = await provider.generate<TriageOutput>({
        systemPrompt: SYSTEM,
        messages,
        schema: TriageOutputSchema,
        temperature: 0.1,
      });

      if (!res.parsed) {
        throw new Error('Failed to parse output');
      }

      return { 
        ...res.parsed, 
        tokenUsage: res.completionTokens ?? 0, 
        latencyMs: res.latencyMs 
      };
    } catch (err: unknown) {
      // Graceful failure: return an error assessment
      const msg = err instanceof Error ? err.message : String(err);
      throw new TriageAgentError(`Triage LLM call failed: ${msg}`);
    }
  }
}

export class TriageAgentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TriageAgentError';
  }
}
