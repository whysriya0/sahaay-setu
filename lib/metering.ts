/**
 * lib/metering.ts
 * Per-case cost/token metering.
 * Price table: sourced from official provider pages, dated.
 * All cost projections labeled "Projected at cloud pricing".
 */

// Price table: USD per 1000 tokens, as of 2025-07
// Source: https://groq.com/pricing (accessed 2025-07) for STT/LLM reference.
// Ollama runs locally — no per-token billing; cloud pricing shown for comparison only.
export const CLOUD_PRICE_TABLE: Record<string, { inputPer1k: number; outputPer1k: number; source: string }> = {
  'groq/llama-3.3-70b':   { inputPer1k: 0.00059, outputPer1k: 0.00079, source: 'https://groq.com/pricing 2025-07' },
  'openai/gpt-4o-mini':   { inputPer1k: 0.00015, outputPer1k: 0.00060, source: 'https://openai.com/pricing 2025-07' },
  'local/ollama':          { inputPer1k: 0,        outputPer1k: 0,        source: 'Local inference — no billing' },
};

export function projectCost(tokens: number | null, model = 'local/ollama'): string {
  if (tokens === null) return 'Not measured';
  const p = CLOUD_PRICE_TABLE[model];
  if (!p || (p.inputPer1k === 0 && p.outputPer1k === 0)) {
    return 'Projected at cloud pricing — local Ollama has no per-token cost';
  }
  const cost = (tokens / 1000) * (p.inputPer1k + p.outputPer1k);
  return `Projected at cloud pricing: ~$${cost.toFixed(5)} (${tokens} tokens @ ${model})`;
}

export interface MeteringRecord {
  caseId: string;
  totalTokens: number | 'Not measured';
  totalLatencyMs: number | 'Not measured';
  costProjection: string;
}

export function buildMeteringRecord(
  caseId: string,
  totalTokens: number | null,
  totalLatencyMs: number | null
): MeteringRecord {
  return {
    caseId,
    totalTokens: totalTokens ?? 'Not measured',
    totalLatencyMs: totalLatencyMs ?? 'Not measured',
    costProjection: projectCost(totalTokens),
  };
}
