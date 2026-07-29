/**
 * app/api/cases/[id]/export/route.ts
 * Export a case's full agent handoff log as JSON or human-readable text.
 */

import { getCaseById, getCaseEvents } from '@/lib/db';
import type { RawCase } from '@/lib/db';

export const runtime = 'nodejs';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const url = new URL(req.url);
  const format = url.searchParams.get('format') || 'json';
  const { id: caseId } = await params;


  const c = getCaseById(caseId);
  if (!c) {
    return Response.json({ error: 'Case not found' }, { status: 404 });
  }

  const events = getCaseEvents(caseId);
  let traceExcerpt: Array<{ text: string; isFlag?: boolean }> = [];
  try { traceExcerpt = JSON.parse(c.trace_excerpt); } catch { /* ok */ }

  if (format === 'text') {
    const lines: string[] = [
      `Sahaay-Setu Case Handoff Log`,
      `════════════════════════════════════════`,
      `Case ID:    ${c.id}`,
      `Patient:    ${c.patient_name ?? 'Unknown'}, Age ${c.age ?? '?'}`,
      `Village:    ${c.village ?? '?'}, ${c.district ?? '?'}`,
      `Urgency:    ${c.urgency ?? '?'}`,
      `PHC:        ${c.phc_name ?? '?'} (${c.phc_distance ?? '?'})`,
      `Call Time:  ${c.call_time ?? '?'}`,
      `State:      ${c.state}`,
      `────────────────────────────────────────`,
      `Case Summary:`,
      c.case_summary ?? '(none)',
      ``,
      `Symptoms:   ${c.symptoms ?? '(none)'}`,
      `Duration:   ${c.duration ?? '(none)'}`,
      `Flagged:    ${c.flagged ? `Yes — ${c.flag_reason}` : 'No'}`,
      `────────────────────────────────────────`,
      `Agent Trace:`,
      ...traceExcerpt.map(l => l.text),
      `────────────────────────────────────────`,
      `Metering:`,
      `  Total Tokens:   ${c.total_tokens != null ? c.total_tokens : 'Not measured'}`,
      `  Total Latency:  ${c.total_latency_ms != null ? `${c.total_latency_ms}ms` : 'Not measured'}`,
      `  Cost Projection: Projected at cloud pricing — local Ollama has no per-token cost`,
      `────────────────────────────────────────`,
      `Audit Events:`,
      ...events.map(e => `  ${e.created_at}  ${e.event_type}  ${e.payload}`),
    ];
    return new Response(lines.join('\n'), {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Content-Disposition': `attachment; filename="case-${caseId}.txt"`,
      },
    });
  }

  // JSON format
  const output = {
    exportedAt: new Date().toISOString(),
    case: {
      id: c.id,
      patientName: c.patient_name,
      village: c.village,
      district: c.district,
      age: c.age,
      urgency: c.urgency,
      phcName: c.phc_name,
      phcDistance: c.phc_distance,
      callTime: c.call_time,
      state: c.state,
      flagged: c.flagged === 1,
      flagReason: c.flag_reason,
      caseSummary: c.case_summary,
      symptoms: c.symptoms,
      duration: c.duration,
      followUpDueAt: c.follow_up_due_at,
      followUpOutcome: c.follow_up_outcome,
      followUpAttempts: c.follow_up_attempts,
      reviewedBy: c.reviewed_by,
      reviewedAt: c.reviewed_at,
    },
    metering: {
      totalTokens: c.total_tokens ?? 'Not measured',
      totalLatencyMs: c.total_latency_ms ?? 'Not measured',
      costProjection: 'Projected at cloud pricing — local Ollama has no per-token cost',
      pricingSource: 'docs/limitations.md §Cost Projection',
    },
    traceExcerpt,
    auditEvents: events.map(e => ({
      eventType: e.event_type,
      payload: (() => { try { return JSON.parse(e.payload); } catch { return {}; } })(),
      createdAt: e.created_at,
    })),
  };

  return Response.json(output, {
    headers: { 'Content-Disposition': `attachment; filename="case-${caseId}.json"` },
  });
}
