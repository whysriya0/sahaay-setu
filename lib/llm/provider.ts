/**
 * lib/llm/provider.ts
 * Shared interface for LLM providers.
 */

export interface LLMMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface GenerateOptions {
  systemPrompt: string;
  messages: LLMMessage[];
  schema?: any; // Zod schema
  temperature?: number;
}

export interface GenerateResult<T = unknown> {
  text: string;
  parsed?: T;
  promptTokens?: number;
  completionTokens?: number;
  latencyMs: number;
}

export interface LLMProvider {
  generate<T>(options: GenerateOptions): Promise<GenerateResult<T>>;
}
