# Sahaay-Setu Demo Runbook

This document provides step-by-step instructions for running the live or replayed judge demo.

---

## 1. Pre-Demo Checklist

1. **Verify Services:**
   - Ollama running locally: `ollama serve`
   - Model present: `ollama pull qwen2.5:7b`
   - Node server running: `npm run dev`
2. **Environment Setup (`.env.local`):**
   ```bash
   OLLAMA_BASE_URL=http://127.0.0.1:11434
   OLLAMA_MODEL=qwen2.5:7b
   DEMO_TIME_SCALE=3600
   ```
3. **Execute One-Command Reset:**
   ```bash
   npx tsx scripts/demo-reset.ts
   ```
   *Output should verify 6 seeded cases spanning urgent, moderate, routine, flagged, escalated, and follow-up due.*

---

## 2. Execution Path

### Path A: Live Triage Walkthrough (`/live`)
1. Open `http://localhost:3000/live`
2. Click **Start Live Conversation** or choose **Scenario A (Dengue Suspect)** from presets.
3. Observe live SSE agent trace panel:
   - Triage Agent → Urgency: `urgent`
   - Verification Agent → Timeline verified
   - Routing Agent → Matches `PHC Motipur (1.9 km)` with `Stock: Simulated for demo`
   - Follow-up Agent → Schedules ASHA callback in 4h (`4h → 4s · demo time`)
4. Inspect the interactive SVG `FacilityMap` showing straight-line distance and approximate location badge.

### Path B: Failure & Contradiction Demonstration (`/live`)
1. Reset input and select **Scenario B (Contradiction Catch)**.
2. Patient initial statement: *"Chest pain since this morning"*.
3. Next patient statement: *"Actually pain has been coming and going for 3 days"*.
4. Observe Verification Agent output:
   - `⚑ CONTRADICTION — "today morning" vs "3 days"`
   - Case flagged for human review (`flagged = 1`).

### Path C: ASHA Board & Observability (`/asha`)
1. Navigate to `http://localhost:3000/asha`.
2. Inspect **Aggregate Observability Strip** at top:
   - `Cases: 6 | Median latency: 1420ms | Median tokens: ~410`
3. Expand `DEMO-2024-0002` (Flagged case):
   - Review flag reason
   - Click **✓ Mark as Reviewed** (state transitions synchronously to reviewed).
4. Click **↓ Export JSON** or **↓ Export Text** to download the exact audit log file.

---

## 3. Fallback Plan (If Ollama / Network Fails Live)

If Ollama crashes or hangs mid-demo:
1. Set `DEMO_REPLAY=true` in `.env.local` or launch mock mode via URL: `http://localhost:3000/live?demo=mock`
2. All turns load from verified deterministic transcripts labeled `Replayed transcript · demo mode`.
3. System degrades gracefully without unhandled promise rejections.
