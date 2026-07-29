# Recording Shot List (Backup Video)

Order of shots for producing a backup demonstration recording.

---

| Shot # | Screen / Scene | Environment / Flags | Description / Action | Audio / Voiceover | Mode |
|---|---|---|---|---|---|
| **Shot 01** | Desktop Shell & Terminal | `OLLAMA_MODEL=qwen2.5:7b` | Run `npx tsx scripts/demo-reset.ts`. Terminal prints seed counts (6 cases). | "Starting with a clean state using our idempotent demo reset script." | **Live** |
| **Shot 02** | `/live` — Triage View | `DEMO_TIME_SCALE=3600` | Click Scenario A preset (Dengue Suspect). Watch real-time SSE stream events fill in trace. | "Patient reports 4 days of fever and arm rash. Triage agent assesses urgency in real time." | **Live** |
| **Shot 03** | `/live` — Routing & Map | Standard | Focus on PHC card, SVG map rendering, and `Stock: Simulated for demo` badge. | "Routing Agent uses Haversine distance math to select nearest PHC with stock." | **Live** |
| **Shot 04** | `/live` — Contradiction | Standard | Input Scenario B (Chest pain contradiction). Verification Agent triggers `⚑ CONTRADICTION`. | "Verification Agent detects timeline conflict and flags case for human ASHA review." | **Live** |
| **Shot 05** | `/live?demo=mock` — Offline Replay | `DEMO_REPLAY=true` | Stop Ollama server. Refresh page in mock mode. Show `Replayed transcript · demo mode` badge. | "If local LLM goes down, system gracefully degrades to deterministic replay." | **Replayed** |
| **Shot 06** | `/asha` — Case Board | Standard | Overview of urgency tiles, aggregate observability strip (latency/tokens), and overdue case. | "ASHA board aggregate strip calculates real runtime median latency and token counts." | **Live** |
| **Shot 07** | `/asha` — Review Action & Export | Standard | Click 'Mark as Reviewed' on flagged case, then click 'Export JSON'. Show downloaded file. | "ASHA worker reviews case, persists state change, and exports audit handoff log." | **Live** |
