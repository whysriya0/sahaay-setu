/**
 * app/api/stt/route.ts
 * Server endpoint for Speech-to-Text via Groq Whisper.
 */

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const t0 = Date.now();

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: 'Groq API key not configured on server', code: 'STT_NOT_CONFIGURED' },
      { status: 503 }
    );
  }

  try {
    const formData = await req.formData();
    const audioFile = formData.get('audio') as File | null;
    const language = (formData.get('language') as string) || 'hi';

    if (!audioFile) {
      return Response.json({ error: 'No audio file provided', code: 'INVALID_FILE' }, { status: 400 });
    }

    if (audioFile.size > 25 * 1024 * 1024) {
      return Response.json({ error: 'Audio file exceeds 25MB limit', code: 'FILE_TOO_LARGE' }, { status: 400 });
    }

    // Send to Groq Whisper API
    const groqForm = new FormData();
    groqForm.append('file', audioFile, audioFile.name || 'audio.webm');
    groqForm.append('model', 'whisper-large-v3-turbo');
    groqForm.append('language', language === 'hi' ? 'hi' : 'en');
    groqForm.append('response_format', 'json');

    const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: groqForm,
    });

    if (!res.ok) {
      const errText = await res.text();
      return Response.json({ error: `Groq STT failed: ${errText}`, code: 'STT_ERROR' }, { status: res.status });
    }

    const data = await res.json();
    const latencyMs = Date.now() - t0;

    return Response.json({
      text: data.text?.trim() || '',
      language,
      latencyMs,
      provider: 'groq',
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown STT error';
    return Response.json({ error: msg, code: 'STT_ERROR' }, { status: 500 });
  }
}
