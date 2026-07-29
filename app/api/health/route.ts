/**
 * app/api/health/route.ts
 * Health endpoint for Ollama connectivity and model status.
 */

const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'qwen2.5:7b';

export async function GET() {
  let status = 'unreachable';
  let hasModel = false;
  let error = null;

  try {
    // Check tags to see if model exists
    const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`);
    if (response.ok) {
      status = 'reachable';
      const data = await response.json();
      const models = data.models || [];
      hasModel = models.some((m: any) => m.name === OLLAMA_MODEL || m.name === `${OLLAMA_MODEL}:latest`);
    } else {
      error = `Ollama returned ${response.status}`;
    }
  } catch (err) {
    error = err instanceof Error ? err.message : String(err);
  }

  return Response.json({
    status,
    modelConfigured: OLLAMA_MODEL,
    hasModel,
    error
  }, {
    status: status === 'reachable' ? 200 : 503,
  });
}
