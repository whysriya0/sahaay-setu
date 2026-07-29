/**
 * app/api/telephony/voice/route.ts
 * TwiML handler for speech gathering turns.
 */

import { isTelephonyEnabled, processTelephonyTurn } from '@/lib/telephony';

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
    const speechResult = (formData.get('SpeechResult') as string) || '';
    const callSid = (formData.get('CallSid') as string) || `TEL-${Date.now()}`;

    if (!speechResult) {
      return new Response(
        `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say language="en-IN">We did not catch that. Please visit the nearest Primary Health Centre if you feel unwell.</Say>
  <Hangup/>
</Response>`,
        { headers: { 'Content-Type': 'text/xml' } }
      );
    }

    const { textResponse, turnCount } = await processTelephonyTurn(callSid, speechResult, []);

    // Enforce maximum 3 turns limit
    if (turnCount >= 3) {
      return new Response(
        `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say language="en-IN">${textResponse}</Say>
  <Say language="en-IN">This concludes the initial automated triage session. An ASHA worker will follow up with you. Goodbye.</Say>
  <Hangup/>
</Response>`,
        { headers: { 'Content-Type': 'text/xml' } }
      );
    }

    const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say language="en-IN">${textResponse}</Say>
  <Gather input="speech" timeout="5" speechTimeout="auto" action="/api/telephony/voice" method="POST">
    <Say language="en-IN">Please continue.</Say>
  </Gather>
  <Say language="en-IN">Thank you. Goodbye.</Say>
  <Hangup/>
</Response>`;

    return new Response(twiml, {
      headers: { 'Content-Type': 'text/xml' },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Telephony voice turn error';
    return new Response(`<Response><Say>An error occurred: ${msg}</Say><Hangup/></Response>`, {
      headers: { 'Content-Type': 'text/xml' },
    });
  }
}
