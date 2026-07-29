/**
 * app/api/cases/[id]/review/route.ts
 * Endpoint to mark a case as reviewed or reopen it for ASHA workflow.
 */

import { markCaseReviewed, reopenCase, getCaseById } from '@/lib/db';

export const runtime = 'nodejs';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: caseId } = await params;

    if (!caseId) {
      return Response.json({ error: 'Missing case id' }, { status: 400 });
    }

    const existing = getCaseById(caseId);
    if (!existing) {
      return Response.json({ error: 'Case not found' }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const action = body.action || 'review';
    const reviewer = body.reviewer || 'ASHA Worker (Sunita)';

    if (action === 'review') {
      const updated = markCaseReviewed(caseId, reviewer);
      return Response.json({ success: true, case: updated });
    } else if (action === 'reopen') {
      const updated = reopenCase(caseId);
      return Response.json({ success: true, case: updated });
    } else {
      return Response.json({ error: 'Invalid action. Must be review or reopen.' }, { status: 400 });
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Review API error';
    return Response.json({ error: msg }, { status: 500 });
  }
}
