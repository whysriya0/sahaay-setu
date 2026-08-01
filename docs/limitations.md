# Single Source of Truth — Limitations & Disclosures Register

This document lists every simulated, approximate, replayed, projected, or demo-only element in Sahaay-Setu across Prompts 1 through 5.

---

## 1. Simulated Elements

- **PHC Medicine & Testing Stock:**
  - *Status:* 100% Simulated.
  - *Disclosure:* Labeled `Simulated for demo` across all DB records, API responses, trace logs, and UI components (`PHC Card`, `FacilityMap`). No live connection to Bihar ABDM/NHA stock APIs exists in this prototype.

- **Automated Voice Callbacks (Follow-up Agent):**
  - *Status:* Simulated inside browser / application event loop.
  - *Disclosure:* Callbacks do not place real PSTN phone calls unless Twilio (Part B) is explicitly configured via `TELEPHONY_ENABLED=true`.

---

## 2. Approximate Elements

- **Health Facility Coordinates:**
  - *Status:* Block / District Centroids.
  - *Disclosure:* When `data/phc_bihar.csv` is absent, the seeded 15 PHCs use approximate coordinates based on block centers. Labeled `location_accuracy: block_centroid` or `(Approximate)` badge in UI.

- **Patient Location:**
  - *Status:* Village-level string matching.
  - *Disclosure:* Patient location is derived from village name lookups (`VILLAGE_COORDS`), not GPS hardware geolocation.

- **Distance Calculations:**
  - *Status:* Haversine Great-Circle Math.
  - *Disclosure:* Distances represent straight-line distance ("as the crow flies"), not road network driving distance or transit time.

---

## 3. Demo-Only & Replayed Elements

- **Demo Time-Compression (`DEMO_TIME_SCALE`):**
  - *Status:* Demo flag enabled.
  - *Disclosure:* When `DEMO_TIME_SCALE > 1` (e.g., 3600), 48-hour follow-up timers elapse in 48 seconds. Visually labeled `48h → 48s · demo time` in UI, events, and audit logs. Production defaults to real time (`DEMO_TIME_SCALE=1`).

- **Replayed Transcripts (`DEMO_REPLAY`):**
  - *Status:* Fallback / Offline demo mode.
  - *Disclosure:* When `DEMO_REPLAY=true` or `?demo=mock` is passed, responses load from static JSON fixtures. Visually labeled `Replayed transcript · demo mode` in trace stream and header.

- **Seeded Demo Cases:**
  - *Status:* Initial database state.
  - *Disclosure:* Seeded test cases are flagged with `is_demo_seed = 1` and labeled `Seeded demo case` in UI badges.

---

## 4. Cost & Token Metering Disclosures

- **Local Inference Costs:**
  - *Status:* $0.00 actual billed spend.
  - *Disclosure:* Ollama (Qwen 2.5:7b) runs locally on host hardware. All per-case dollar figures are labeled `Projected at cloud pricing` calculated from public benchmark rate tables (`docs/limitations.md §Cost Projection`).

- **Token & Latency Measurement:**
  - *Status:* Measured at runtime per agent step.
  - *Disclosure:* If LLM provider response metadata omits token counts, output is displayed as `Not measured` — never estimated or filled with dummy numbers.

---

## 5. Telephony (Twilio Proof Path)

- **Carrier Integration:**
  - *Status:* Behind flag `TELEPHONY_ENABLED=false`.
  - *Disclosure:* Outbound/inbound PSTN calls require valid Twilio credentials, public webhook tunnel (Ngrok), and caller allowlist matching. Completely disabled by default.

---

## 6. Authentication & Privacy Disclosures (DPDP Act)

- **ASHA Dashboard Access Control:**
  - *Status:* Bypassed for hackathon review.
  - *Disclosure:* `/asha` allows direct public review without login. Production architecture enforces ABDM Health Worker OAuth 2.0 authentication to comply with India's DPDP Act 2023 for sensitive health data.

---

## 7. Hosting & Persistence Topology

- **Vercel Cloud Deployment:**
  - *Status:* Cloud hosting using `DEMO_REPLAY=true` fallback engine and auto-seeding.
  - *Disclosure:* Vercel functions execute in stateless serverless environments where SQLite is ephemeral. Production field deployments run on local edge hardware at PHC district hospitals with persistent SQLite WAL storage.

