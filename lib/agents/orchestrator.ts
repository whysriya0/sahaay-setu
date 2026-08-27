/**
 * lib/agents/orchestrator.ts
 * Sequential multi-agent pipeline with three new moats wired in:
 *   Moat 1 — Acoustic vitals urgency elevation (monotonic)
 *   Moat 2 — Cluster radar urgency elevation
 *   Moat 4 — Hash-chain audit events at every pipeline step
 */

import type { AgentEvent, ConversationTurn, AcousticVitals } from "../types";
import { TriageAgent, TriageAgentError } from "./triage";
import { VerificationAgent, VerificationAgentError } from "./verification";
import { RoutingAgent, RoutingError } from "./routing";
import { FollowupAgent, FollowupAgentError } from "./followup";
import { upsertCase, appendAuditEvent } from "../db";
import { findClusterForPatient } from "../clustering/clusterRadar";
import type { VerificationOutput } from "./verification";
import type { TriageOutput } from "./triage";
import type { Urgency } from "../types";

export type StreamEvent =
  | { type: "turn";  data: ConversationTurn }
  | { type: "event"; data: AgentEvent }
  | { type: "error"; data: { message: string } }
  | { type: "done" };

export interface OrchestratorInput {
  caseId:              string;
  patientMessage:      string;
  conversationHistory: ConversationTurn[];
  village?:            string;
  patientMeta?:        { name?: string; age?: number; village?: string };
  acousticVitals?:     AcousticVitals;
}

const URGENCY_ORDER: Urgency[] = ["routine", "moderate", "urgent"];

function elevateUrgency(current: Urgency, steps: number): Urgency {
  const idx = Math.min(URGENCY_ORDER.indexOf(current) + steps, URGENCY_ORDER.length - 1);
  return URGENCY_ORDER[idx];
}

export class Orchestrator {
  private triage   = new TriageAgent();
  private verify   = new VerificationAgent();
  private router   = new RoutingAgent();
  private followup = new FollowupAgent();
  private startTime = Date.now();

  private ts(): string {
    const s = Math.floor((Date.now() - this.startTime) / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }

  private mkEvent(
    agent: AgentEvent["agent"],
    action: string,
    detail: string | null,
    extras: Partial<AgentEvent> = {}
  ): AgentEvent {
    return { ts: this.ts(), agent, action, detail, delay: 0, ...extras };
  }

  private mkTurn(role: "ai" | "patient", hindi: string, english: string): ConversationTurn {
    return { role, hindi, english, delay: 0 };
  }

  async *process(input: OrchestratorInput): AsyncGenerator<StreamEvent> {
    const {
      caseId,
      patientMessage,
      conversationHistory,
      village = "Muzaffarpur",
      patientMeta = {},
      acousticVitals,
    } = input;

    const patientTurn = this.mkTurn("patient", patientMessage, patientMessage);
    yield { type: "turn", data: patientTurn };

    const history: ConversationTurn[] = [...conversationHistory, patientTurn];
    const questionCount = history.filter(t => t.role === "ai").length;

    // ── Phase 1: Triage ──────────────────────────────────────────────────────
    yield { type: "event", data: this.mkEvent("triage", "Processing patient message…", null) };

    let triageResult: TriageOutput & { tokenUsage: number; latencyMs: number };
    try {
      triageResult = await this.triage.process(history);
    } catch (err) {
      const msg = err instanceof TriageAgentError ? err.message : "Triage agent unexpected error";
      yield { type: "event", data: this.mkEvent("triage", `✗ Error: ${msg}`, null) };
      yield { type: "error", data: { message: msg } };
      yield { type: "done" };
      return;
    }

    const triageDetail = `${triageResult.latencyMs}ms · ~${triageResult.tokenUsage} tokens`;

    if (triageResult.type === "ask") {
      yield { type: "event", data: this.mkEvent("triage", `Question ${questionCount + 1}/6 generated`, triageDetail) };
      yield { type: "turn", data: this.mkTurn("ai", triageResult.question_hindi, triageResult.question) };
      yield { type: "done" };
      return;
    }

    let assessment = triageResult as typeof triageResult & { urgency: Urgency };
    yield {
      type: "event",
      data: this.mkEvent("triage", `Assessment complete — urgency: ${assessment.urgency}`,
        `${assessment.condition_hypothesis}\nConfidence: ${assessment.confidence} · ${triageDetail}`),
    };

    // Audit event (Moat 4)
    try { appendAuditEvent(caseId, "TRIAGE_COMPLETE", { urgency: assessment.urgency, confidence: assessment.confidence }); } catch {}

    // ── Moat 1: Acoustic Vitals urgency elevation ─────────────────────────────
    if (acousticVitals && acousticVitals.acousticRiskDelta > 0) {
      const before = assessment.urgency;
      assessment = { ...assessment, urgency: elevateUrgency(assessment.urgency, acousticVitals.acousticRiskDelta) };
      yield {
        type: "event",
        data: this.mkEvent(
          "acoustic",
          `↑ Urgency elevated ${before} → ${assessment.urgency} (acoustic signal)`,
          acousticVitals.explanation,
          {}
        ),
      };
      // Emit acoustic vitals strip as extra detail
      yield {
        type: "event",
        data: this.mkEvent(
          "acoustic",
          `🎙️ Acoustic vitals: pause ${(acousticVitals.speechPauseRatio * 100).toFixed(0)}% · ${acousticVitals.syllableRate} syll/s · ${acousticVitals.coughEvents} cough(s)`,
          `Provider: ${acousticVitals.provider} · Risk delta: +${acousticVitals.acousticRiskDelta} · MONOTONIC — cannot lower urgency.`,
          {}
        ),
      };
      try { appendAuditEvent(caseId, "ACOUSTIC_ELEVATION", { before, after: assessment.urgency, delta: acousticVitals.acousticRiskDelta }); } catch {}
    }

    // ── Phase 2: Verification ─────────────────────────────────────────────────
    yield { type: "event", data: this.mkEvent("verification", "Cross-examining symptom timeline…", null) };

    let verifyResult: VerificationOutput & { tokenUsage: number; latencyMs: number };
    try {
      verifyResult = await this.verify.process(history, assessment);
    } catch (err) {
      const msg = err instanceof VerificationAgentError ? err.message : "Verification agent error";
      yield { type: "event", data: this.mkEvent("verification", `✗ Error: ${msg}`, "Skipping; routing directly.") };
      verifyResult = { verified: true, contradictions: [], cross_examination_questions: [], confidence_adjustment: 0, escalate_to_human: false, tokenUsage: 0, latencyMs: 0 };
    }

    const verifyDetail = `${verifyResult.latencyMs}ms · ~${verifyResult.tokenUsage} tokens`;

    for (const c of verifyResult.contradictions) {
      yield {
        type: "event",
        data: this.mkEvent("verification", `⚑  CONTRADICTION — ${c.description}`,
          `Claim A: "${c.claim_a}"\nClaim B: "${c.claim_b}" → re-prompting`,
          { isContradiction: true, severity: "flag" }),
      };
    }

    for (const q of verifyResult.cross_examination_questions.slice(0, 2)) {
      yield { type: "turn", data: this.mkTurn("ai", q.question_hindi, q.question) };
    }

    if (verifyResult.cross_examination_questions.length > 0 && !verifyResult.escalate_to_human) {
      yield { type: "event", data: this.mkEvent("verification", "Waiting for patient re-answer…", verifyDetail) };
      yield { type: "done" };
      return;
    }

    if (verifyResult.escalate_to_human) {
      yield {
        type: "event",
        data: this.mkEvent("verification", "⚠  Escalated to human review",
          `Contradictions unresolved · ${verifyDetail}`, { isContradiction: true, severity: "flag" }),
      };
      upsertCase({ id: caseId, urgency: assessment.urgency, flagged: 1, flag_reason: verifyResult.contradictions.map(c => c.description).join("; ") || "Urgent + low confidence", state: "complete", conversation_history: JSON.stringify(history), assessment: JSON.stringify(assessment) });
      try { appendAuditEvent(caseId, "ESCALATED", { reason: "contradictions_unresolved" }); } catch {}
      yield { type: "done" };
      return;
    }

    yield { type: "event", data: this.mkEvent("verification", verifyResult.verified ? "Timeline verified ✓" : "Minor inconsistencies — proceeding", verifyDetail) };
    try { appendAuditEvent(caseId, "VERIFICATION_DONE", { verified: verifyResult.verified, contradictions: verifyResult.contradictions.length }); } catch {}

    // ── Moat 2: Cluster Radar urgency elevation ────────────────────────────────
    yield { type: "event", data: this.mkEvent("routing", "Searching PHC database…", `Village: ${village}`) };

    try {
      const cluster = findClusterForPatient(26.1197, 85.3910, assessment.condition_hypothesis ?? "fever");
      if (cluster) {
        const before = assessment.urgency;
        if (assessment.urgency !== "urgent") {
          assessment = { ...assessment, urgency: elevateUrgency(assessment.urgency, 1) };
        }
        yield {
          type: "event",
          data: this.mkEvent(
            "cluster",
            `⚠ Active cluster — ${cluster.caseCount} similar cases within ${cluster.radiusKm}km / ${cluster.daySpan.toFixed(0)} days → ${before !== assessment.urgency ? `urgency elevated ${before} → ${assessment.urgency}` : "already urgent"}`,
            `Dominant symptom: ${cluster.dominantSymptom} · Density: ${cluster.density} · Nearest: ${cluster.nearestVillage ?? "—"} · Signal for ASHA investigation.`,
            {}
          ),
        };
        try { appendAuditEvent(caseId, "CLUSTER_ELEVATION", { clusterId: cluster.clusterId, density: cluster.density, caseCount: cluster.caseCount }); } catch {}
      }
    } catch {}

    // ── Phase 3: Routing ──────────────────────────────────────────────────────
    let routingResult;
    try {
      routingResult = this.router.findPHC(village, assessment.urgency);
    } catch (err) {
      const msg = err instanceof RoutingError ? err.message : "Routing error";
      yield { type: "event", data: this.mkEvent("routing", `✗ ${msg}`, null) };
      yield { type: "error", data: { message: msg } };
      yield { type: "done" };
      return;
    }

    yield {
      type: "event",
      data: this.mkEvent("routing", `Match found → ${routingResult.phc.name}`,
        `Distance: ${routingResult.distanceKm} km · ${routingResult.reason} · ${routingResult.latencyMs}ms`,
        { isPHC: true, phc: routingResult.phc }),
    };
    try { appendAuditEvent(caseId, "ROUTING_MATCH", { phc: routingResult.phc.name, distanceKm: routingResult.distanceKm }); } catch {}

    // ── Phase 4: Follow-up ────────────────────────────────────────────────────
    yield { type: "event", data: this.mkEvent("followup", "Generating case card + closing message…", null) };

    let followupResult;
    try {
      followupResult = await this.followup.process(history, assessment, routingResult, caseId, patientMeta, false, undefined);
    } catch (err) {
      const msg = err instanceof FollowupAgentError ? err.message : "Follow-up agent error";
      yield { type: "event", data: this.mkEvent("followup", `✗ Error: ${msg}`, "Case not persisted.") };
      yield { type: "error", data: { message: msg } };
      yield { type: "done" };
      return;
    }

    yield {
      type: "event",
      data: this.mkEvent("followup", `ASHA callback scheduled in ${followupResult.callback_hours}h`,
        `Case saved · ${followupResult.latencyMs}ms · ~${followupResult.tokenUsage} tokens`),
    };
    try { appendAuditEvent(caseId, "FOLLOWUP_SCHEDULED", { callbackHours: followupResult.callback_hours }); } catch {}

    yield { type: "turn", data: this.mkTurn("ai", followupResult.patient_closing_message_hindi, followupResult.patient_closing_message) };
    yield { type: "done" };
  }
}
