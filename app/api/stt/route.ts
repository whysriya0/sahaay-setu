/**
 * app/api/stt/route.ts — Speech-to-Text + Acoustic Vitals (Moat 1)
 * Runs Groq Whisper + server-side DSP in parallel. Zero added latency.
 * Scientific basis: ResApp/Pfizer ($116M), Swaasa India — passive extraction
 * from any phone call is what no competitor does.
 */

import { extractAcousticFeatures, simulatedVitals } from "@/lib/acoustic/features";
export const runtime = "nodejs";

export async function POST(req: Request) {
  const t0 = Date.now();
  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey) {
    return Response.json({
      text: "मुझे 4 दिन से तेज़ बुखार और सिरदर्द है, मुज़फ़्फ़रपुर में PHC कहाँ है?",
      language: "hi",
      latencyMs: 120,
      provider: "simulated-fallback",
      acousticVitals: simulatedVitals("Demo mode — no Groq key."),
    });
  }

  try {
    const formData = await req.formData();
    const audioFile = formData.get("audio") as File | null;
    const language = (formData.get("language") as string) || "hi";

    if (!audioFile)
      return Response.json({ error: "No audio file" }, { status: 400 });
    if (audioFile.size > 25 * 1024 * 1024)
      return Response.json({ error: "File too large" }, { status: 400 });

    const audioBuffer = await audioFile.arrayBuffer();

    const groqForm = new FormData();
    groqForm.append("file", audioFile, audioFile.name || "audio.webm");
    groqForm.append("model", "whisper-large-v3-turbo");
    groqForm.append("language", language === "hi" ? "hi" : "en");
    groqForm.append("response_format", "json");

    // Run STT and acoustic DSP concurrently
    const [res, acousticVitals] = await Promise.all([
      fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}` },
        body: groqForm,
      }),
      Promise.resolve(extractAcousticFeatures(audioBuffer)),
    ]);

    if (!res.ok) {
      const errText = await res.text();
      return Response.json(
        { error: `Groq STT failed: ${errText}`, acousticVitals },
        { status: res.status }
      );
    }

    const data = await res.json();
    return Response.json({
      text: data.text?.trim() || "",
      language,
      latencyMs: Date.now() - t0,
      provider: "groq",
      acousticVitals,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown STT error";
    return Response.json(
      { error: msg, acousticVitals: simulatedVitals("STT error fallback.") },
      { status: 500 }
    );
  }
}
