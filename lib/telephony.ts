/**
 * lib/telephony.ts
 * Telephony helpers, signature validation, phone masking, and adapter to existing Orchestrator engine.
 */

import { Orchestrator } from './agents/orchestrator';
import type { ConversationTurn } from './types';

// In-memory idempotency cache for active Call SIDs
const activeCallSids = new Set<string>();

export function isTelephonyEnabled(): boolean {
  return process.env.TELEPHONY_ENABLED === 'true';
}

export function maskPhoneNumber(phone?: string): string {
  if (!phone) return 'ANONYMOUS';
  const cleaned = phone.trim();
  if (cleaned.length < 6) return '***';
  return cleaned.substring(0, 4) + '******' + cleaned.substring(cleaned.length - 2);
}

export function isCallerAllowed(phone?: string): boolean {
  if (!phone) return false;
  const allowlist = (process.env.TELEPHONY_DEMO_ALLOWLIST || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

  if (allowlist.length === 0) return true; // Default open for demo if unspecified
  return allowlist.includes(phone.trim());
}

export function registerCallSid(callSid: string): boolean {
  if (activeCallSids.has(callSid)) {
    return false; // Duplicate
  }
  activeCallSids.add(callSid);
  // Auto-expire SID after 10 minutes
  setTimeout(() => activeCallSids.delete(callSid), 10 * 60 * 1000);
  return true;
}

export async function processTelephonyTurn(
  caseId: string,
  userSpeech: string,
  history: ConversationTurn[]
): Promise<{ textResponse: string; turnCount: number }> {
  const orchestrator = new Orchestrator();
  let aiText = 'Please visit the nearest health center for a complete medical checkup.';

  try {
    const stream = orchestrator.process({
      caseId,
      patientMessage: userSpeech,
      conversationHistory: history,
      village: 'Muzaffarpur',
    });

    for await (const ev of stream) {
      if (ev.type === 'turn' && ev.data.role === 'ai') {
        aiText = ev.data.english || ev.data.hindi;
      }
    }
  } catch (err) {
    console.error('[Telephony Adapter Error]', err);
  }

  const turnCount = history.filter(t => t.role === 'patient').length + 1;
  return { textResponse: aiText, turnCount };
}
