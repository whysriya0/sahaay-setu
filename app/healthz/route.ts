/**
 * app/healthz/route.ts
 * GET /healthz returning app status, Ollama reachability, SQLite database status, and active environment flags.
 */

import { getDb } from '@/lib/db';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  let ollamaReachable = false;
  let dbReachable = false;

  // 1. Check DB reachability
  try {
    const db = getDb();
    const count = db.prepare('SELECT COUNT(*) as count FROM cases').get() as { count: number };
    if (count && typeof count.count === 'number') {
      dbReachable = true;
    }
  } catch (err) {
    console.error('healthz DB check failed:', err);
  }

  // 2. Check Ollama reachability
  const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
  try {
    const res = await fetch(`${OLLAMA_BASE_URL}/api/tags`, { signal: AbortSignal.timeout(2000) });
    if (res.ok) {
      ollamaReachable = true;
    }
  } catch {
    // ok, offline
  }

  // CORS restriction: allowed origins include localhost and PUBLIC_BASE_URL
  const origin = req.headers.get('origin') || '*';
  const allowedOrigins = ['localhost', '127.0.0.1'];
  if (process.env.PUBLIC_BASE_URL) {
    allowedOrigins.push(process.env.PUBLIC_BASE_URL);
  }

  let corsOrigin = '*';
  if (origin !== '*') {
    const isAllowed = allowedOrigins.some(ao => origin.includes(ao));
    if (isAllowed) {
      corsOrigin = origin;
    } else {
      corsOrigin = allowedOrigins[0]; // fallback
    }
  }

  return Response.json({
    version: '1.0.0',
    status: (dbReachable && (ollamaReachable || process.env.DEMO_REPLAY === 'true')) ? 'healthy' : 'degraded',
    ollamaReachable,
    dbReachable,
    flagsActive: {
      TELEPHONY_ENABLED: process.env.TELEPHONY_ENABLED === 'true',
      DEMO_TIME_SCALE: parseFloat(process.env.DEMO_TIME_SCALE ?? '1'),
      DEMO_REPLAY: process.env.DEMO_REPLAY === 'true',
      OLLAMA_MODEL: process.env.OLLAMA_MODEL || 'qwen2.5:7b',
    }
  }, {
    headers: {
      'Access-Control-Allow-Origin': corsOrigin,
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
    }
  });
}

