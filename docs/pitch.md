# Pitch Script (3 Minutes) — Sahaay-Setu

**Target Audience:** Judges / Evaluators
**Total Allocation:** 180 seconds

---

## 0:00 – 0:20 | Beat 1: Cold Open (Scenario A Start)
* **Screen State:** Live Triage View (`/live`).
* **Action:** Click "Start Demo", type/speak: *"Mera beta 4 din se bukhar se tapan me hai aur uske haath par laal daane nikle hain"* (My son has high fever for 4 days and red rash on arms).
* **Script:** 
  > "In rural Bihar, an ASHA activist receives dozens of panic calls daily. Sahaay-Setu is an AI triage and routing co-pilot that cross-examines symptoms, checks local health facility stock, and schedules automated follow-up callbacks — without losing clinical safety."

---

## 0:20 – 0:50 | Beat 2: Problem Statement & Architecture
* **Screen State:** Live Triage Trace Stream (SSE panel).
* **Script:** 
  > "Sahaay-Setu runs a four-agent deterministic state machine powered by a local 7B LLM (Ollama / Qwen 2.5). Agent 1 triages urgency and clinical indicators. Agent 2 verifies timeline consistency to catch contradictions. Agent 3 selects the nearest PHC based on Haversine distance and real stock availability. Agent 4 schedules the ASHA callback."

---

## 0:50 – 1:20 | Beat 3: Failure-Catch Beat (Scenario B)
* **Screen State:** Live Triage View (`/live`), inputting contradictory statement: *"Mujhe aaj subah se seene me dard hai"* followed by *"Dard 3 din se ho raha hai"*.
* **Action:** Verification Agent detects contradiction `⚑ CONTRADICTION — "today morning" vs "3 days"`.
* **Script:** 
  > "LLMs hallucinate and patients get confused under stress. When Verification Agent detects a timeline contradiction, it does NOT guess. It prompts the patient to clarify or immediately escalates the case to human ASHA review. Safety is fail-closed by design."

---

## 1:20 – 1:50 | Beat 4: Honest Metrics & Observability
* **Screen State:** ASHA Case Board (`/asha`). Point to Aggregate Observability Strip & Case Export.
* **Script:** 
  > "We do not show fake benchmarks. Our dashboard meters real runtime performance: median latency (1420ms), median tokens per call (~410 tokens). Local Ollama inference costs $0.00 per token. We project cloud API equivalents at ~$0.0003/call for judges evaluating cloud deployments."

---

## 1:50 – 2:30 | Beat 5: Follow-Up & Watchdog Loop
* **Screen State:** ASHA Case Board (`/asha`). Filter by "Follow-up due" / Overdue case.
* **Script:** 
  > "Healthcare doesn't stop after the call. Every case schedules a callback (12h urgent / 48h routine). In demo mode (`DEMO_TIME_SCALE=3600`), 48 hours compress into 48 seconds. If a patient remains unresponsive after 2 attempts or an urgent case sits unreviewed, the escalation watchdog automatically elevates it to the top of the ASHA board."

---

## 2:30 – 3:00 | Beat 6: Limitations & Next Steps
* **Screen State:** ASHA Case Board expanded case showing `(Simulated for demo)` stock labels and `(Approximate)` distance badges.
* **Script:** 
  > "To stay 100% honest: PHC medicine stock is simulated for this demo, block-centroid coordinates are marked approximate, and offline replay mode allows zero-network judge reviews. Next step: integrating Bihar ABDM live stock APIs and carrier-grade IVR. Thank you!"
