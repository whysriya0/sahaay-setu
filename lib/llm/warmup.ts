/**
 * lib/llm/warmup.ts
 * Sends a tiny request to Ollama to ensure the model is loaded into VRAM.
 */

import { OllamaProvider } from './ollama';

const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'qwen2.5:7b';

let _warmed = false;

export async function warmupOllama() {
  if (_warmed) return;
  
  try {
    // 1. Check if model exists
    const tagsRes = await fetch(`${OLLAMA_BASE_URL}/api/tags`);
    if (tagsRes.ok) {
      const data = await tagsRes.json();
      const models = data.models || [];
      const hasModel = models.some((m: any) => m.name === OLLAMA_MODEL || m.name === `${OLLAMA_MODEL}:latest`);
      
      if (!hasModel) {
        console.error('\n' + '='.repeat(60));
        console.error(`🚨 OLLAMA MODEL NOT FOUND: ${OLLAMA_MODEL}`);
        console.error('=' + '='.repeat(59));
        console.error(`Please open a new terminal window and run:`);
        console.error(`\n    ollama pull ${OLLAMA_MODEL}\n`);
        console.error(`The application will throw errors until the model is downloaded.`);
        console.error('='.repeat(60) + '\n');
        return; // Don't attempt warmup if missing
      }
    }

    // 2. Perform warmup
    const provider = new OllamaProvider();
    console.log(`[Ollama] Warming up ${OLLAMA_MODEL}...`);
    const t0 = Date.now();
    await provider.generate({
      systemPrompt: 'You are a helpful assistant.',
      messages: [{ role: 'user', content: 'Say hi.' }],
      temperature: 0.1,
    });
    console.log(`[Ollama] Warmup complete in ${Date.now() - t0}ms`);
    _warmed = true;
  } catch (err) {
    console.error('[Ollama] Warmup failed:', err instanceof Error ? err.message : err);
  }
}
