# Sahaay-Setu — Rural AI Health Triage Co-Pilot

Sahaay-Setu is an offline-first multi-agent voice pipeline that brings clinical-grade symptom triage and routing to the 400 million feature-phone users in rural India. By answering patient-initiated missed calls, the system automatically calls back to conduct a structured voice interview in local languages (Hindi/English). Powered by a local 7B LLM (Ollama/Qwen2.5) running on-premise at a Primary Health Center (PHC), it delivers a zero marginal API cost structure (₹0 per patient) while maintaining absolute clinical safety through dedicated contradiction verification, deterministic Haversine routing, and persistent ASHA worker follow-up loops.

---

## Screenshots

| 1. Dial-in Simulator | 2. Live Multi-Agent Trace & Map | 3. ASHA Case Management Board |
| :---: | :---: | :---: |
| ![Dial-in Simulator](docs/assets/home.png) | ![Live Triage Trace](docs/assets/live_triage.png) | ![ASHA Board](docs/assets/asha_board.png) |

*(Real screenshots captured from the running application. Mock placeholders available at [docs/assets/](file:///C:/Users/Admin/.gemini/antigravity/scratch/sahaay-setu/docs/assets/))*

---

## System Architecture

```mermaid
graph TD
    %% Define styles
    classDef agent fill:#f9f9f9,stroke:#333,stroke-width:2px;
    classDef db fill:#e5f5e0,stroke:#31a354,stroke-width:2px;
    classDef ext fill:#ece7f2,stroke:#0570b0,stroke-dasharray: 5 5;
    classDef flag fill:#fee0d2,stroke:#de2d26,stroke-width:2px;

    %% Components
    A[Patient Feature Phone] -->|Missed Call / IVR| B(Call Gateway / Web Audio API)
    B -->|Stream Audio / Text| C{Multi-Agent Engine}
    
    subgraph Multi-Agent Triage Pipeline
        C --> D[Triage Agent 1]:::agent
        D -->|Symptom Interview| E[Verification Agent 2]:::agent
        E -->|Check Contradictions| F{Contradiction Detected?}
        F -->|Yes: Flag Case| G[Escalate to Human ASHA]:::flag
        F -->|No: Verify Timeline| H[Routing Agent 3]:::agent
        H -->|Haversine Coordinates Math| I[(SQLite: PHC Facilities)]:::db
        H --> J[Follow-up Agent 4]:::agent
    end

    J -->|Schedule 12h/48h Callback| K[(SQLite: Cases & Events)]:::db
    G -->|Persist Flag Reason| K
    
    subgraph Background Scheduler & UI
        K --> L[Scheduler Tick Watchdog]
        L -->|Overdue Review / Worsened Symptoms| M[Elevate Case Position]:::flag
        K --> N[ASHA Dashboard UI /asha]
        M --> N
    end

    %% External & LLM interactions
    D -.->|Local Inference| O[Local Ollama / Qwen 2.5:7b]:::ext
    E -.->|Local Inference| O
    J -.->|Local Inference| O
```

---

## Try It

- **Live Demo Link:** https://sahaay-setu.vercel.app
- **Mock Demo (no Ollama needed):** https://sahaay-setu.vercel.app/live?demo=mock
- **Walkthrough Video:** `[ADD VIDEO LINK HERE]`

---

## Quickstart

Verify the installation and seed cases in less than 2 minutes:

### 1. Prerequisites
- **Node.js** v20+
- **Ollama** installed locally (`ollama serve`)
- Pull Qwen 2.5 model:
  ```bash
  ollama pull qwen2.5:7b
  ```

### 2. Installation & Setup
1. Clone the repository and navigate to the project directory:
   ```bash
   git clone <repo-url> sahaay-setu
   cd sahaay-setu
   ```
2. Copy the environment template:
   ```bash
   cp .env.example .env.local
   ```
3. Seed the local SQLite database with initial deterministic demo cases:
   ```bash
   npx tsx scripts/demo-reset.ts
   ```

### 3. Running the Server
Start the Next.js server locally:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser:
- `/` — Web dialer and missed call gateway simulator.
- `/live` — Interactive live triage console with real-time SSE stream events and SVG facility map.
- `/asha` — Case worker review board with urgency filters, cost/token metering, and JSON/Text log exporters.

---

## Topology & Deployment Modes

Sahaay-Setu supports three deployment topologies depending on the operational environment:

| Mode | Infrastructure | Persistence | AI Inference | Primary Use Case |
|---|---|---|---|---|
| **On-Premise PHC Edge** | Local Edge PC at PHC | Local Disk SQLite (`sahaay-setu.db`) | Local Ollama (`qwen2.5:7b`) | **Production Field Deployment** (₹0 marginal API cost, offline-first) |
| **Vercel Cloud Demo** | Vercel Serverless Host | Ephemeral Memory DB + Auto-Seed | Deterministic Replay Engine (`DEMO_REPLAY=true`) | **High-Availability Judge Review** (Always accessible via public URL) |
| **Live Tunnel Mode** | Local Dev + Tunnel (`npm run tunnel`) | Local Disk SQLite (`sahaay-setu.db`) | Local Ollama (`qwen2.5:7b`) | **Live Remote Demonstration** (Tunneling local Ollama to public web) |

---

## Security & Privacy (DPDP Act Compliance)

- **Sensitive Health Data:** Patient symptom transcripts and clinical triage outputs are classified as sensitive personal data under India's Digital Personal Data Protection (DPDP) Act 2023.
- **On-Premise Privacy:** In field production, all patient records remain on local district hospital disk storage (SQLite WAL mode) and are never transmitted to third-party cloud LLM APIs.
- **Authentication Disclosure:** For hackathon review, the authentication gate on `/asha` is bypassed to allow instant judge inspection (`🔒 Demo Access: Auth Gate Bypassed`). Production architecture integrates Ayushman Bharat Digital Mission (ABDM) Health Worker OAuth 2.0 authentication.

---

## Simulation vs PSTN Telephony

- **Web Dialer Simulator:** The homepage and `/live` interactive phone container use an in-browser Web Audio API simulator for instant demonstration.
- **PSTN Telephony Gateway:** Carrier PSTN phone calls are supported behind an environment flag (`TELEPHONY_ENABLED=true`) via Twilio/Exotel IVR webhook handlers located under `/api/telephony/voice`.

---

## Honest Disclosures & Inventory

- **PHC Stock Data:** Inventory levels are simulated for demonstration purposes. Production integration will query the ABDM / NHA e-Aushadhi logistics API.
- **Facility Coordinates:** Village distances are calculated via Haversine great-circle math using Bihar block centroids (`location_accuracy: block_centroid`).


---

## Third-Party Licenses & Data Sources

- **Primary Health Center (PHC) Directory:** Seeded using geographic coordinates and block boundaries from the *Bihar Health Department Directory 2024*.
- **Ollama Engine:** Runs open-source Qwen 2.5 (Apache 2.0 license).
- **SQLite Database:** Powered by the open-source serverless database engine.

---

## License

This project is licensed under the [MIT License](LICENSE).
