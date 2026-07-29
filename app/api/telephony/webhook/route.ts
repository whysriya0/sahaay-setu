/**
 * app/api/telephony/webhook/route.ts
 * Twilio incoming webhook handler for proof-of-concept telephony callbacks.
 */

import { isTelephonyEnabled, isCallerAllowed, maskPhoneNumber, registerCallSid } from '@/lib/telephony';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  if (!isTelephonyEnabled()) {
    return new Response('<Response><Say>Telephony disabled.</Say><Hangup/></Response>', {
      status: 403,
      headers: { 'Content-Type': 'text/xml' },
    });
  }

  try {
    const formData = await req.formData();
    const callSid = (formData.get('CallSid') as string) || `CALL-${Date.now()}`;
    const fromNumber = (formData.get('From') as string) || '';

    console.log(`[Telephony] Incoming call SID: ${callSid}, From: ${maskPhoneNumber(fromNumber)}`);

    if (!isCallerAllowed(fromNumber)) {
      console.warn(`[Telephony] Call rejected for non-allowlisted caller: ${maskPhoneNumber(fromNumber)}`);
      return new Response(
        '<Response><Say>This demo is currently limited to registered allowlist numbers.</Say><Hangup/></Response>',
        { headers: { 'Content-Type': 'text/xml' } }
      );
    }

    registerCallSid(callSid);

    const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say language="en-IN">Namaste. Welcome to Sahaay Setu health triage. Please describe your symptoms after the beep.</Say>
  <Gather input="speech" timeout="5" speechTimeout="auto" action="/api/telephony/voice" method="POST">
    <Say language="en-IN">Please speak now.</Say>
  </Gather>
  <Say language="en-IN">We did not hear any response. Goodbye.</Say>
  <Hangup/>
</Response>`;

    return new Response(twiml, {
      headers: { 'Content-Type': 'text/xml' },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Telephony webhook error';
    return new Response(`<Response><Say>An error occurred: ${msg}</Say><Hangup/></Response>`, {
      headers: { 'Content-Type': 'text/xml' },
    });
  }
}
