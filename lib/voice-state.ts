/**
 * lib/voice-state.ts
 * Lifecycle & state management for Sahaay-Setu voice loop.
 * Lifecycle: idle -> listening -> transcribing -> thinking -> speaking -> idle (or error -> idle)
 */

export type VoiceState = 'idle' | 'listening' | 'transcribing' | 'thinking' | 'speaking' | 'error';

export interface VoiceTiming {
  sttMs?: number;
  agentsMs?: number;
  ttsMs?: number;
  totalMs?: number;
}

export function getSupportedMimeType(): string {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    return 'audio/webm';
  }
  const types = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/wav',
  ];
  for (const type of types) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return '';
}
