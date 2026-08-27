/**
 * app/api/cases/[id]/verify/route.ts
 * GET — verifies the SHA-256 hash-chain audit log for a case (Moat 4).
 */
import { verifyChain } from "@/lib/db";
export const runtime = "nodejs";

export async function GET(_req: Request, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  if (!id) return Response.json({ error: "Missing case ID" }, { status: 400 });
  try {
    const result = verifyChain(id);
    return Response.json({
      caseId: id,
      ...result,
      message: result.valid
        ? `Chain intact — ${result.events} event${result.events !== 1 ? "s" : ""} verified`
        : `Chain broken at event #${result.brokenAt} of ${result.events}`,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Verify error";
    return Response.json({ error: msg }, { status: 500 });
  }
}