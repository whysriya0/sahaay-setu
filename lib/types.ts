// lib/types.ts

export type Urgency = 'urgent' | 'moderate' | 'routine';
export type AgentType = 'triage' | 'verification' | 'routing' | 'followup' | 'acoustic' | 'cluster';

/** Paralinguistic biomarkers extracted server-side from call audio (DSP only, no ML).
 *  acousticRiskDelta is MONOTONIC — it can only RAISE urgency, never lower it. */
export interface AcousticVitals {
  speechPauseRatio: number;   // 0–1: fraction of frames below silence threshold (higher = more pauses)
  syllableRate: number;       // RMS peaks/sec — proxy for speaking rate (lower = slower/laboured)
  coughEvents: number;        // count of abrupt high-energy short-duration spikes
  meanEnergy: number;         // overall RMS energy level (0–1 normalised)
  acousticRiskDelta: 0 | 1 | 2; // urgency steps to elevate (MONOTONIC: never negative)
  explanation: string;        // human-readable summary for case card
  provider: 'dsp' | 'simulated-fallback';
}

/** A spatiotemporal cluster of similar-symptom cases within a geographic radius. */
export interface ClusterAlert {
  clusterId: string;
  centroidLat: number;
  centroidLng: number;
  radiusKm: number;
  caseCount: number;
  dominantSymptom: string;    // e.g. "fever+joint-pain"
  daySpan: number;            // days from earliest to latest case in cluster
  density: 'emerging' | 'active' | 'critical';
  firstSeenAt: string;        // ISO timestamp
  nearestVillage?: string;
}

export interface ConversationTurn {
  role: 'ai' | 'patient';
  hindi: string;     // Primary text (Devanagari for patient, Roman Hindi for AI)
  english: string;   // Subtitle translation
  delay: number;     // ms from call-start when this turn renders
}

export interface AgentEvent {
  ts: string;        // Display timestamp e.g. "0:04"
  agent: AgentType;
  action: string;    // One-line description
  detail: string | null; // Expandable detail (mono text)
  delay: number;     // ms from call-start
  isContradiction?: boolean;
  isPHC?: boolean;   // Triggers PHC card render after event
  severity?: string;
  phc?: PHC;
}


export interface StockItem {
  name: string;
  status: string;
}

export interface PHC {
  name: string;
  distance: string;
  ward: string;
  stock: StockItem[];
  locationAccuracy?: 'exact' | 'block_centroid' | 'district_centroid' | 'unknown';
  lat?: number;
  lng?: number;
  alternatives?: Array<{
    name: string;
    distance: string;
    ward: string;
    locationAccuracy?: string;
  }>;
}

export interface TraceLine {
  text: string;
  isFlag?: boolean;
}

export interface Case {
  id: string;
  patientName: string;
  village: string;
  district: string;
  age: number;
  urgency: Urgency;
  chiefComplaint: string;
  chiefComplaintHi: string;
  phcName: string;
  phcDistance: string;
  callbackHours: number;
  flagged: boolean;
  flagReason?: string;
  caseSummary: string;
  symptoms: string;
  duration: string;
  callTime: string;
  traceExcerpt: TraceLine[];
  reviewed?: boolean;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  createdAt?: string;
  state?: string;
  followUpDueAt?: string | null;
  followUpOutcome?: string | null;
  followUpAttempts?: number;
  reviewOverdueAt?: string | null;
  totalTokens?: number | null;
  totalLatencyMs?: number | null;
  isDemoSeed?: boolean;
}
