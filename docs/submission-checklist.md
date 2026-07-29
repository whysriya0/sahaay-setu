# Submission Checklist

Follow this checklist step-by-step for submission.

---

## 1. Media Assets & Links
- [ ] Record backup/walkthrough video following `docs/recording-shot-list.md`.
- [ ] Upload video to YouTube / Vimeo / Loom (unlisted or public).
- [ ] Edit `README.md` and replace `[Demo Video Link Placeholder]` with the actual URL.
- [ ] Take real screenshots of the app (Home, Live Triage with SVG map, ASHA Dashboard with overdue highlight) and save them to `docs/assets/` as:
  - `docs/assets/home.png`
  - `docs/assets/live_triage.png`
  - `docs/assets/asha_board.png`
- [ ] Verify screenshot links in `README.md`.

---

## 2. Remote Uptime & Uptime Window Setup
- [ ] Make sure local Ollama is active with Qwen 2.5:7b model:
  ```bash
  ollama serve
  ollama pull qwen2.5:7b
  ```
- [ ] Start the Next.js server with the public tunnel:
  ```bash
  npm run tunnel
  ```
- [ ] Copy the printed `🌐 Sahaay-Setu Public URL for Judge` link.
- [ ] Verify that `/healthz` works on the public URL and returns `healthy`.
- [ ] Ensure `DEMO_REPLAY=false` is set during active judging windows, or `DEMO_REPLAY=true` as a backup fallback if hosting/Ollama environment fluctuates.

---

## 3. Submission Details Form Fields (Ready to Paste)

### **Title**
Sahaay-Setu

### **One-liner**
A zero-cost offline-first AI clinical co-pilot for rural ASHA health workers in Bihar, answering missed calls to triage, verify, and route patients deterministically.

### **Description**
> *Word Count: ~180 words*

Sahaay-Setu is an offline-first multi-agent voice pipeline built to bridge the digital divide for 400 million feature-phone users in rural India.

Patients dial the Sahaay-Setu number, triggering a free missed call. Our system automatically calls back, conducting a diagnostic symptom interview in Hindi or English. The call runs sequentially through a 4-agent pipeline powered by a local 7B LLM (Ollama/Qwen2.5) running on-premise at a PHC, requiring ₹0 in marginal API costs.

The pipeline sets a new standard for clinical safety:
1. **Triage Agent** conducts a focused interview.
2. **Verification Agent** cross-examines answers to catch timeline contradictions, flagging mismatches.
3. **Routing Agent** deterministically calculates nearest facilities via Haversine distance, matching stock availability.
4. **Follow-up Agent** drafts structured case cards for ASHA workers.

An automated background scheduler ticks locally to trigger time-scaled follow-up checks, escalating to the ASHA Dashboard if a patient's condition worsens or remains unreviewed. 

Includes full text/voice modes, offline replay backups, and per-case cost/token metering.

### **Tags**
Healthcare, Multi-Agent, Offline-First, Local LLM, Ollama, Next.js, SQLite, Rural India

### **Team Info**
- Team Name: Team Sahaay
- Member 1: ASHA Triage Co-pilot Developer
