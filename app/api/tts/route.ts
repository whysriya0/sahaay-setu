/**
 * app/api/tts/route.ts
 * Server endpoint for Text-to-Speech via Sarvam AI.
 */

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const t0 = Date.now();

  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: 'Sarvam API key not configured on server', code: 'TTS_NOT_CONFIGURED' },
      { status: 503 }
    );
  }

  try {
    const { text, language = 'hi-IN' } = await req.json();

    if (!text || typeof text !== 'string') {
      return Response.json({ error: 'Missing text parameter', code: 'INVALID_INPUT' }, { status: 400 });
    }

    const res = await fetch('https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': apiKey,
      },
      body: JSON.stringify({
        inputs: [text],
        target_language_code: language === 'en' ? 'en-IN' : 'hi-IN',
        speaker: 'meera',
        pitch: 0,
        pace: 1.0,
        loudness: 1.5,
        speech_sample_rate: 22050,
        enable_preprocessing: true,
        model: 'bulbul:v1',
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return Response.json({ error: `Sarvam TTS failed: ${errText}`, code: 'TTS_ERROR' }, { status: res.status });
    }

    const data = await res.json();
    const audioBase64 = data.audios?.[0] || '';
    const latencyMs = Date.now() - t0;

    return Response.json({
      audio: audioBase64,
      latencyMs,
      provider: 'sarvam',
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown TTS error';
    return Response.json({ error: msg, code: 'TTS_ERROR' }, { status: 500 });
  }
}
