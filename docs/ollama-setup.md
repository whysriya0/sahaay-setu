# Ollama Setup Guide for Sahaay-Setu

This guide explains how to configure and run the local Ollama provider for the Sahaay-Setu multi-agent engine.

## Prerequisites

1. Install [Ollama](https://ollama.com/) for your operating system.
2. Start the Ollama server (it usually runs automatically in the background on `http://127.0.0.1:11434`).

## Downloading Models

We recommend `qwen2.5:7b` for the best balance of speed and JSON-following capabilities on standard hardware.

Open a terminal and pull the model:
```bash
ollama pull qwen2.5:7b
```

*(Optional) If you have a machine with >16GB of VRAM, you can use the 14b model without any code changes:*
```bash
ollama pull qwen2.5:14b
```

## Configuration

By default, the application connects to local Ollama. You can override these in your `.env.local` if needed:

```env
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=qwen2.5:7b
```

## Running the Application

1. Ensure the Ollama background service is running.
2. The Next.js server will automatically send a tiny "warmup" request to Ollama on startup to load the model into VRAM. This prevents the first real patient turn from experiencing cold-start latency.
3. Start the Next.js dev server:
   ```bash
   pnpm dev
   ```

## Smoke Testing

To verify your Ollama installation and ensure the model consistently outputs valid JSON according to our Zod schemas, run the automated smoke test. It will run 10 simulated patient triage loops through the full multi-agent pipeline and report latency, peak RAM, and JSON validation success.

```bash
npx tsx scripts/smoke-test.ts
```

## Troubleshooting

- **Connection Refused:** Ensure Ollama is running. Verify `http://127.0.0.1:11434/api/tags` loads in your browser.
- **Model Not Found:** If you see "Model Not Found", ensure you have pulled the exact model tag specified in `OLLAMA_MODEL`.
- **Parsing Errors (Retries):** The agents will automatically retry once if Ollama outputs invalid JSON. If it fails twice, it will emit a graceful failure event in the trace. If you see high failure rates, consider using the `14b` model or sticking to `qwen2.5` rather than smaller models like `llama3.2:3b`.
