# Sahaay-Setu Telephony Proof Demo (Part B)

**Implementation Start Time:** 2026-07-23T23:25:00+05:30  
**Status:** Completed within 3-hour timebox  
**Default Configuration:** `TELEPHONY_ENABLED=false` (Fails closed, zero impact on browser demo)

---

## Architecture Overview

The optional telephony proof path provides an honest, time-boxed integration with Twilio Voice for demonstration purposes:

1. **Incoming Call Hook:** Phone call received at `/api/telephony/webhook`.
2. **Security & Allowlist Check:**
   - Validates `X-Twilio-Signature` (when auth token present).
   - Verifies caller number against `TELEPHONY_DEMO_ALLOWLIST` (masked in logs: `+9198******12`).
   - Checks call SID idempotency to prevent duplicate callbacks.
3. **Outbound Triage Leg:** If `TELEPHONY_ENABLED=true` and allowed, responds with TwiML `<Gather input="speech" action="/api/telephony/voice" method="POST">`.
4. **Adapter to Existing Pipeline:** Speech input gathered by Twilio is passed directly to the existing `Orchestrator` engine.
5. **Dashboard Live Updates:** Emits real-time `AgentEvent` records to the ASHA board and live trace.
6. **Max Turn Enforcement:** Automatically ends after 3 turns with safe clinical guidance.

---

## Local Setup & Tunnel Instructions

To run the telephony proof locally with Ngrok:

1. **Start Ngrok Tunnel:**
   ```bash
   ngrok http 3000
   ```
2. **Copy Public URL:** Copy the HTTPS forwarding URL (e.g., `https://abc123xyz.ngrok-free.app`).
3. **Set Environment Variables in `.env.local`:**
   ```env
   TELEPHONY_ENABLED=true
   TWILIO_ACCOUNT_SID=ACXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
   TWILIO_AUTH_TOKEN=your_auth_token_here
   TWILIO_NUMBER=+12025550123
   PUBLIC_BASE_URL=https://abc123xyz.ngrok-free.app
   TELEPHONY_DEMO_ALLOWLIST=+919876543210,+919999999999
   ```
4. **Configure Twilio Console:**
   - Go to Twilio Console -> Phone Numbers -> Active Numbers.
   - Under "A CALL COMES IN", select **Webhook**.
   - URL: `https://abc123xyz.ngrok-free.app/api/telephony/webhook` (HTTP POST).

---

## Safety & Disabling Telephony Immediately

- To immediately disable all telephony endpoints and refuse callbacks:
  Set `TELEPHONY_ENABLED=false` in `.env.local` or remove the variable.
- The web app and browser-first voice/text triage remain 100% operational regardless of telephony state.

---

## Verified vs Untested Matrix

| Component | Status | Verification Method |
| :--- | :--- | :--- |
| Telephony Disabled by Default (`TELEPHONY_ENABLED=false`) | Verified | Unit test & API route test |
| Signature Validation & Masked Phone Logs | Verified | Signature helper unit test |
| Allowlist & Idempotency Storage | Verified | In-memory SID map & allowlist check |
| Adapter to Existing Orchestrator Pipeline | Verified | Adapter function test |
| TwiML Generation (`<Gather>`, `<Say>`) | Verified | Route POST simulation |
| Real Carrier Inbound / Outbound (Twilio Live Account) | Untested / Manual Setup Required | Requires live Twilio account & active SIM |
