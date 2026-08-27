/**
 * app/api/triage/stream/route.ts
 * POST — streams SSE pipeline events.
 * Now accepts acousticVitals (Moat 1) for urgency elevation.
 */
import { Orchestrator } from "@/lib/agents/orchestrator";
import type { ConversationTurn } from "@/lib/types";
import type { AcousticVitals } from "@/lib/types";
import { warmupOllama } from "@/lib/llm/warmup";
import { startScheduler } from "@/lib/scheduler";
import { runClusterRadar } from "@/lib/clustering/clusterRadar";

export const runtime = "nodejs";

warmupOllama();
startScheduler();

// Refresh cluster radar on module load (non-blocking)
try { runClusterRadar(); } catch {}

export async function POST(req: Request) {
  let body: {
    caseId: string;
    patientMessage: string;
    conversationHistory: ConversationTurn[];
    village?: string;
    patientMeta?: { name?: string; age?: number; village?: string };
    acousticVitals?: AcousticVitals;
  };

  try { body = await req.json(); }
  catch { return new Response("Invalid JSON body", { status: 400 }); }

  const { caseId, patientMessage, conversationHistory = [], village, patientMeta, acousticVitals } = body;
  if (!caseId || !patientMessage)
    return new Response("Missing caseId or patientMessage", { status: 400 });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      function emit(data: object) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      }
      try {
        const orchestrator = new Orchestrator();
        for await (const event of orchestrator.process({
          caseId, patientMessage, conversationHistory, village, patientMeta, acousticVitals,
        })) {
          emit(event);
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Unknown error";
        emit({ type: "error", data: { message: msg } });
        emit({ type: "done" });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-store",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

export async function GET() {
  const greeting: ConversationTurn = {
    role: "ai",
    hindi: "नमस्ते, मैं सहाय-सेतु से बोल रही हूँ। आपने मिस्ड कॉल दी थी — मैं आपकी सेवा में हाज़िर हूँ। कृपया अपनी तकलीफ़ बताएँ।",
    english: "Hello, I'\''m calling from Sahaay-Setu. You gave a missed call — I'\''m here to help. Please describe your problem.",
    delay: 0,
  };
  return Response.json({ turn: greeting });
}
