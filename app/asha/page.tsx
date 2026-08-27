'use client';
/**
 * app/asha/page.tsx — ASHA Case Board, now powered by /api/cases (SQLite).
 * Falls back to empty state gracefully if API is unavailable.
 */

import { useEffect, useReducer, useCallback, useState } from 'react';
import Navbar from '@/components/Navbar';
import type { Case, ClusterAlert } from '@/lib/types';


/* ── State ─────────────────────────────────────────────────────────────── */
type Filter = 'all' | 'urgent' | 'moderate' | 'routine';
interface State {
  cases:       Case[];
  loading:     boolean;
  error:       string | null;
  filter:      Filter;
  flaggedOnly: boolean;
  expandedId:  string | null;
  clockStr:    string;
  aggregate:   { total: number; medianLatencyMs: number | null; medianTokens: number | null } | null;
}
type Action =
  | { type: 'SET_CASES'; cases: Case[]; aggregate: State['aggregate'] }
  | { type: 'SET_LOADING'; loading: boolean }
  | { type: 'SET_ERROR'; error: string }
  | { type: 'SET_FILTER'; filter: Filter }
  | { type: 'TOGGLE_FLAGGED' }
  | { type: 'TOGGLE_EXPAND'; id: string }
  | { type: 'SET_CLOCK'; str: string };

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'SET_CASES':    return { ...s, cases: a.cases, loading: false, error: null, aggregate: a.aggregate };
    case 'SET_LOADING':  return { ...s, loading: a.loading };
    case 'SET_ERROR':    return { ...s, error: a.error, loading: false };
    case 'SET_FILTER':   return { ...s, filter: a.filter, expandedId: null };
    case 'TOGGLE_FLAGGED': return { ...s, flaggedOnly: !s.flaggedOnly, expandedId: null };
    case 'TOGGLE_EXPAND': return { ...s, expandedId: s.expandedId === a.id ? null : a.id };
    case 'SET_CLOCK':    return { ...s, clockStr: a.str };
    default: return s;
  }
}

const INIT: State = {
  cases: [], loading: true, error: null,
  filter: 'all', flaggedOnly: false, expandedId: null, clockStr: '',
  aggregate: null,
};

/* ── Helpers ───────────────────────────────────────────────────────────── */
function urgencyLabel(u: string) { return u.charAt(0).toUpperCase() + u.slice(1); }
function callbackStr(h: number) {
  if (h < 2)  return `callback in ${Math.round(h * 60)}m`;
  if (h < 48) return `callback in ${h}h`;
  return 'callback scheduled';
}

/* ── Component ─────────────────────────────────────────────────────────── */
export default function AshaPage() {
  const [s, dispatch] = useReducer(reducer, INIT);
  const [clusters, setClusters] = useState<ClusterAlert[]>([]);

  /* Fetch cases & clusters */
  const fetchCases = useCallback(async () => {
    dispatch({ type: 'SET_LOADING', loading: true });
    try {
      const res = await fetch('/api/cases');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json() as { cases: Case[]; aggregate?: State['aggregate'] };
      dispatch({ type: 'SET_CASES', cases: data.cases, aggregate: data.aggregate ?? null });
    } catch (err) {
      dispatch({ type: 'SET_ERROR', error: err instanceof Error ? err.message : 'Failed to load cases' });
    }
  }, []);

  const fetchClusters = useCallback(async () => {
    try {
      const res = await fetch('/api/clusters');
      if (res.ok) {
        const data = await res.json();
        setClusters(data.clusters || []);
      }
    } catch {}
  }, []);

  /* Live clock */
  useEffect(() => {
    function tick() {
      dispatch({
        type: 'SET_CLOCK',
        str: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }) + ' IST',
      });
    }
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    fetchCases();
    fetchClusters();
  }, [fetchCases, fetchClusters]);


  const [searchQuery, setSearchQuery] = useState('');

  /* Filtered and Urgency-Sorted cases — review-overdue cases float to top within urgency */
  const urgencyWeight: Record<string, number> = { urgent: 0, moderate: 1, routine: 2 };
  const filtered = s.cases
    .filter(c => {
      const uMatch = s.filter === 'all' || c.urgency === s.filter;
      const fMatch = !s.flaggedOnly || c.flagged;
      const q = searchQuery.toLowerCase().trim();
      const qMatch = !q || c.patientName.toLowerCase().includes(q) || c.village.toLowerCase().includes(q) || c.id.toLowerCase().includes(q);
      return uMatch && fMatch && qMatch;
    })

    .sort((a, b) => {
      const uw = (urgencyWeight[a.urgency] ?? 2) - (urgencyWeight[b.urgency] ?? 2);
      if (uw !== 0) return uw;
      // Review-overdue cases float within their urgency tier
      const ao = a.reviewOverdueAt ? 0 : 1;
      const bo = b.reviewOverdueAt ? 0 : 1;
      return ao - bo;
    });

  /* Counts */
  const counts = { urgent: 0, moderate: 0, routine: 0 };
  s.cases.forEach(c => counts[c.urgency]++);
  const flaggedCount = s.cases.filter(c => c.flagged).length;

  /* ── Render ──────────────────────────────────────────────────────────── */
  return (
    <>
      <Navbar />

      {/* Dark status bar */}
      <div style={{
        background: 'var(--surface-dark)', padding: '9px 32px',
        display: 'flex', alignItems: 'center', gap: 24,
        fontFamily: 'var(--font-mono)', fontSize: '.68rem', color: 'rgba(255,255,255,.35)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--agent-triage)' }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'currentColor', display: 'inline-block', animation: 'blink 2s infinite' }} />
          System operational
        </div>
        <span style={{ color: 'rgba(255,255,255,.12)' }}>|</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <ClockIcon /> {s.clockStr || '–'}
        </div>
        <span style={{ color: 'rgba(255,255,255,.12)' }}>|</span>
        <div>Local AI · Ollama · qwen2.5:7b · live from SQLite</div>
        <button
          onClick={fetchCases}
          style={{
            marginLeft: 'auto', background: 'none', border: '1px solid rgba(255,255,255,.12)',
            color: 'rgba(255,255,255,.4)', padding: '3px 10px', borderRadius: 4,
            fontFamily: 'var(--font-mono)', fontSize: '.65rem', cursor: 'pointer',
          }}
        >
          ↺ Refresh
        </button>
      </div>

      <main className="dash-layout">
        {/* Privacy & Auth Gate Disclosure Banner */}
        <div style={{
          background: 'var(--primary-light)',
          border: '1px solid var(--primary-border)',
          borderRadius: 'var(--radius)',
          padding: '10px 16px',
          marginBottom: 20,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          fontFamily: 'var(--font-mono)',
          fontSize: '.74rem',
          color: 'var(--primary)',
        }}>
          <span>🔒 <strong>Demo Access:</strong> ASHA Worker Auth Gate Bypassed for Review · Production Enforces ABDM Health Worker OAuth 2.0 (DPDP Act Sensitive Health Data Compliant)</span>
        </div>

        {/* ── Moat 2: Cluster Watch Outbreak Radar Panel ───────────────────── */}
        {clusters.length > 0 && (
          <div className="cluster-watch-panel fade-up visible">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'var(--font-mono)', fontSize: '.78rem', fontWeight: 700, color: '#F59E0B' }}>
                <span>🗺️ CLUSTER WATCH</span>
                <span style={{ fontSize: '.65rem', background: 'rgba(245,158,11,0.2)', color: '#FCD34D', padding: '2px 6px', borderRadius: 4 }}>
                  {clusters.length} active cluster{clusters.length !== 1 ? 's' : ''} detected
                </span>
              </div>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '.62rem', color: 'rgba(255,255,255,.4)' }}>
                DBSCAN (5km / 7d) · Signal for ASHA investigation
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 10 }}>
              {clusters.map((c, i) => (
                <div key={i} className="cluster-alert-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <span style={{ fontWeight: 700, color: '#FCD34D' }}>{c.dominantSymptom}</span>
                    <span className={`density-${c.density}`} style={{ fontSize: '.62rem', textTransform: 'uppercase', fontWeight: 700 }}>
                      {c.density} ({c.caseCount} cases)
                    </span>
                  </div>
                  <div style={{ color: 'rgba(255,255,255,.6)', fontSize: '.65rem' }}>
                    Centroid: {c.centroidLat}, {c.centroidLng} · R={c.radiusKm}km · {c.daySpan.toFixed(0)}d span
                  </div>
                  {c.nearestVillage && (
                    <div style={{ color: 'rgba(245,158,11,.8)', fontSize: '.62rem', marginTop: 2 }}>
                      📍 Nearest hamlet: {c.nearestVillage}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}


        {/* Header */}
        <div className="dash-header fade-up visible">
          <div>
            <h1 className="dash-title">ASHA Case Board</h1>
            <div className="dash-meta">
              <LocationIcon />
              Ward 12, Muzaffarpur — Bihar
              <span className="dash-meta-sep">·</span>
              <CalendarIcon />
              {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '.68rem', color: 'var(--ink-40)' }}>ASHA Worker ID</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '.78rem', color: 'var(--ink)', fontWeight: 500 }}>ASHA-MZ-12-047</div>
            </div>
            <div style={{
              width: 36, height: 36, borderRadius: '50%', background: 'var(--primary)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'white', fontFamily: 'var(--font-display)', fontSize: '1rem', fontWeight: 600,
            }}>A</div>
          </div>
        </div>


        {/* Urgency tiles */}
        <div className="urgency-row fade-up visible" role="group" aria-label="Case urgency summary">
          {(['urgent', 'moderate', 'routine'] as const).map(u => (
            <button
              key={u}
              className={`urgency-tile tile-${u}`}
              onClick={() => dispatch({ type: 'SET_FILTER', filter: u })}
              aria-label={`Filter by ${u}`}
            >
              <div className="tile-count">{counts[u]}</div>
              <div className="tile-label">{urgencyLabel(u)} cases</div>
            </button>
          ))}
        </div>

        {/* Aggregate observability strip */}
        <div style={{
          display: 'flex', gap: 24, padding: '10px 0',
          fontFamily: 'var(--font-mono)', fontSize: '.68rem', color: 'var(--ink-40)',
          borderBottom: 'var(--border)', marginBottom: 4,
        }} role="status" aria-label="Aggregate metrics">
          <span>Cases: <strong style={{ color: 'var(--ink)' }}>{s.aggregate?.total ?? '—'}</strong></span>
          <span>Median latency: <strong style={{ color: 'var(--ink)' }}>
            {s.aggregate?.medianLatencyMs != null ? `${s.aggregate.medianLatencyMs}ms` : '—'}
          </strong></span>
          <span>Median tokens: <strong style={{ color: 'var(--ink)' }}>
            {s.aggregate?.medianTokens != null ? String(s.aggregate.medianTokens) : '—'}
          </strong></span>
          <span style={{ color: 'var(--ink-20)', fontSize: '.62rem', marginLeft: 'auto' }}>
            Computed from stored data · empty fields show — not zero
          </span>
        </div>

        {/* Filter bar */}
        <div className="filter-bar fade-up visible" role="group" aria-label="Case filters">
          {(['all', 'urgent', 'moderate', 'routine'] as const).map(f => (
            <button
              key={f}
              className={`filter-tab${s.filter === f ? ' active' : ''}`}
              onClick={() => dispatch({ type: 'SET_FILTER', filter: f })}
              aria-pressed={s.filter === f}
            >
              {f === 'all' ? 'All cases' : urgencyLabel(f)}
            </button>
          ))}
          <span className="filter-sep" aria-hidden="true" />
          <button
            className="flag-toggle"
            id="flag-toggle"
            onClick={() => dispatch({ type: 'TOGGLE_FLAGGED' })}
            aria-label="Show flagged cases only"
          >
            <div className={`toggle-sw${s.flaggedOnly ? ' on' : ''}`} role="switch" aria-checked={s.flaggedOnly}>
              <div className="toggle-knob" />
            </div>
            Flagged only
            {flaggedCount > 0 && (
              <span style={{
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                width: 18, height: 18, borderRadius: '50%', background: 'var(--accent)',
                color: 'white', fontSize: '.6rem', fontWeight: 600, marginLeft: 4,
              }}>{flaggedCount}</span>
            )}
          </button>

          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center' }}>
            <input
              type="text"
              placeholder="🔍 Search patient, village, ID…"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              style={{
                padding: '6px 12px', border: 'var(--border)', borderRadius: 'var(--radius-sm)',
                fontFamily: 'var(--font-body)', fontSize: '.74rem', width: 220,
                background: 'white', outline: 'none', color: 'var(--ink)',
              }}
            />
          </div>

        </div>

        {/* Cases list */}
        <div className="cases-list fade-up visible" id="cases-list" role="list" aria-label="Case cards">

          {s.loading && (
            <div style={{
              padding: 48, textAlign: 'center', fontFamily: 'var(--font-mono)',
              fontSize: '.78rem', color: 'var(--ink-40)',
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12,
            }}>
              <div style={{ animation: 'blink 1s infinite', fontSize: '1.5rem' }}>●</div>
              Loading cases from database…
            </div>
          )}

          {!s.loading && s.error && (
            <div style={{
              padding: 32, margin: '0 auto',
              background: 'var(--accent-light)', border: '1px solid var(--accent-border)',
              borderRadius: 'var(--radius)', fontFamily: 'var(--font-mono)', fontSize: '.78rem',
              color: 'var(--accent)', maxWidth: 480,
            }}>
              <strong>Failed to load cases:</strong> {s.error}
              <br /><br />
              Make sure <code>pnpm dev</code> is running and SQLite is initialized.
              <button onClick={fetchCases} style={{
                display: 'block', marginTop: 12, background: 'var(--accent)',
                color: 'white', border: 'none', padding: '6px 14px', borderRadius: 4,
                cursor: 'pointer', fontFamily: 'var(--font-mono)', fontSize: '.72rem',
              }}>Retry</button>
            </div>
          )}

          {!s.loading && !s.error && filtered.length === 0 && (
            <div className="empty-state">
              <div className="empty-icon-wrap">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
                </svg>
              </div>
              <div className="empty-title">No cases match this filter</div>
              <div className="empty-sub">Switch to &ldquo;All&rdquo; or disable the flagged-only toggle</div>
            </div>
          )}

          {!s.loading && filtered.map(c => (
            <CaseCard
              key={c.id}
              caseData={c}
              expanded={s.expandedId === c.id}
              onToggle={() => dispatch({ type: 'TOGGLE_EXPAND', id: c.id })}
              onRefresh={fetchCases}
            />
          ))}
        </div>

        {/* Footer note */}
        <div style={{ marginTop: 32, padding: '16px 0', borderTop: 'var(--border)' }}>
          <p style={{ fontFamily: 'var(--font-mono)', fontSize: '.68rem', color: 'var(--ink-40)', lineHeight: 1.6 }}>
            <strong style={{ color: 'var(--ink-60)' }}>Note:</strong> Cases load live from SQLite — new calls from the Live Triage view appear here automatically. PHC stock data is seeded from realistic Bihar PHC records. Real ABDM/NHA integration planned for P4.
          </p>
        </div>

      </main>
    </>
  );
}

/* ── CaseCard component ─────────────────────────────────────────────────── */
function CaseCard({ caseData: c, expanded, onToggle, onRefresh }: {
  caseData: Case;
  expanded: boolean;
  onToggle: () => void;
  onRefresh?: () => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [verifyState, setVerifyState] = useState<{ verifying: boolean; msg: string | null; valid: boolean | null }>({
    verifying: false, msg: null, valid: null
  });

  const handleVerifyChain = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (verifyState.verifying) return;
    setVerifyState({ verifying: true, msg: null, valid: null });
    try {
      const res = await fetch(`/api/cases/${c.id}/verify`);
      const data = await res.json();
      setVerifyState({ verifying: false, msg: data.message || 'Verified', valid: data.valid });
    } catch {
      setVerifyState({ verifying: false, msg: 'Verification failed', valid: false });
    }
  };

  const handleReviewAction = async (e: React.MouseEvent, action: 'review' | 'reopen') => {

    e.stopPropagation();
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/cases/${c.id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, reviewer: 'Sunita (ASHA)' }),
      });
      if (res.ok && onRefresh) {
        onRefresh();
      }
    } catch { /* error handling */ }
    setSubmitting(false);
  };

  const isOverdue = !!c.reviewOverdueAt;

  return (
    <div
      className={`case-card urgency-${c.urgency}${expanded ? ' expanded' : ''}${isOverdue ? ' urgency-overdue' : ''}`}
      style={isOverdue ? { outline: '2px solid var(--accent)', outlineOffset: -2 } : undefined}
      role="listitem"
      tabIndex={0}
      aria-expanded={expanded}
      onClick={onToggle}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') onToggle(); }}
    >
      {/* Card header */}
      <div className="case-header">
        <div>
          <div className="case-id">{c.id}</div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '.62rem', color: 'var(--ink-40)', marginTop: 2 }}>{c.callTime}</div>
        </div>
        <div className="case-patient">
          <div className="case-patient-name">{c.patientName}, {c.age}</div>
          <div className="case-patient-loc">{c.village} · {c.district}</div>
        </div>
        <div>
          <div className="case-complaint">{c.chiefComplaint}</div>
          <div className="case-complaint-hi">{c.chiefComplaintHi}</div>
        </div>
        <div className="case-meta-col">
          <span className={`badge badge-${c.urgency}`}>{urgencyLabel(c.urgency)}</span>
          {isOverdue && (
            <span className="badge badge-flagged" style={{ animation: 'blink 2s infinite' }}>
              ⏱ Review overdue
            </span>
          )}
          {c.isDemoSeed && (
            <span className="badge" style={{ background: 'rgba(0,0,0,.06)', color: 'var(--ink-40)', border: '1px solid rgba(0,0,0,.1)', fontSize: '.6rem' }}>
              Seeded demo case
            </span>
          )}
          {c.reviewed ? (
            <span className="badge" style={{ background: '#EAF4EE', color: '#2D6A4F', border: '1px solid #C3E6CB' }}>
              ✓ Reviewed by {c.reviewedBy || 'Sunita (ASHA)'}
            </span>
          ) : c.flagged ? (
            <span className="badge badge-flagged">⚑ Flagged — needs review</span>
          ) : (
            <span className="badge badge-verified">✓ Verified by agent</span>
          )}
          <div className="case-callback">{callbackStr(c.callbackHours)}</div>
        </div>
        <div style={{ marginLeft: 8, flexShrink: 0, color: 'var(--ink-40)' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
            style={{ transform: expanded ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }}>
            <polyline points="6 9 12 15 18 9"/>
          </svg>
        </div>
      </div>

      {/* Expanded content */}
      {expanded && (
        <div className="case-expand">
          <div>
            <div className="expand-col-title">Case Summary</div>
            <div className="expand-field">
              <div className="expand-key">Summary</div>
              <div className="expand-val">{c.caseSummary}</div>
            </div>
            <div className="expand-field">
              <div className="expand-key">Symptoms</div>
              <div className="expand-val">{c.symptoms}</div>
            </div>
            <div className="expand-field">
              <div className="expand-key">Duration</div>
              <div className="expand-val">{c.duration}</div>
            </div>
            <div className="expand-field">
              <div className="expand-key">Routed to</div>
              <div className="expand-val">
                {c.phcName}{' '}
                <span style={{ color: 'var(--ink-40)', fontSize: '.8em' }}>({c.phcDistance})</span>
              </div>
            </div>
            {c.flagged && c.flagReason && (
              <div className="expand-field">
                <div className="expand-key" style={{ color: 'var(--accent)' }}>Flag reason</div>
                <div className="expand-val" style={{ color: 'var(--accent)' }}>{c.flagReason}</div>
              </div>
            )}
            {c.followUpDueAt && (
              <div className="expand-field">
                <div className="expand-key">Follow-up due</div>
                <div className="expand-val" style={{ fontFamily: 'var(--font-mono)', fontSize: '.78rem' }}>
                  {new Date(c.followUpDueAt).toLocaleString('en-IN')}
                  {parseFloat(process.env.NEXT_PUBLIC_DEMO_TIME_SCALE ?? '1') > 1
                    ? ` · ${c.callbackHours}h → demo time`
                    : ''}
                </div>
              </div>
            )}
            {c.followUpOutcome && (
              <div className="expand-field">
                <div className="expand-key">Follow-up outcome</div>
                <div className="expand-val">{c.followUpOutcome} (attempt {c.followUpAttempts ?? 0})</div>
              </div>
            )}
            {(c.totalTokens != null || c.totalLatencyMs != null) && (
              <div className="expand-field">
                <div className="expand-key">Metering</div>
                <div className="expand-val" style={{ fontFamily: 'var(--font-mono)', fontSize: '.75rem', color: 'var(--ink-60)' }}>
                  Tokens: {c.totalTokens != null ? c.totalTokens : 'Not measured'}&nbsp;&nbsp;
                  Latency: {c.totalLatencyMs != null ? `${c.totalLatencyMs}ms` : 'Not measured'}&nbsp;&nbsp;
                  <span style={{ color: 'var(--ink-40)' }}>Projected at cloud pricing · local Ollama has no per-token cost</span>
                </div>
              </div>
            )}

            {/* Review Action Controls */}
            <div style={{ marginTop: 16, paddingTop: 12, borderTop: 'var(--border-subtle, 1px solid rgba(0,0,0,0.1))' }}>
              {c.reviewed ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '.72rem', color: 'var(--primary)' }}>
                    ✓ Reviewed by {c.reviewedBy || 'Sunita'} at {c.reviewedAt ? new Date(c.reviewedAt).toLocaleTimeString() : 'today'}
                  </span>
                  <button
                    className="btn btn-outline"
                    onClick={(e) => handleReviewAction(e, 'reopen')}
                    disabled={submitting}
                    style={{ fontSize: '.72rem', padding: '4px 10px' }}
                  >
                    ↺ Reopen Case
                  </button>
                </div>
              ) : (
                <button
                  className="btn btn-primary"
                  onClick={(e) => handleReviewAction(e, 'review')}
                  disabled={submitting}
                  style={{ fontSize: '.75rem', padding: '6px 14px' }}
                >
                  {submitting ? 'Saving…' : '✓ Mark as Reviewed'}
                </button>
              )}
            </div>

            {/* Export handoff log */}
            <div style={{ marginTop: 10 }}>
              <a
                href={`/api/cases/${c.id}/export?format=json`}
                download
                onClick={e => e.stopPropagation()}
                style={{
                  fontFamily: 'var(--font-mono)', fontSize: '.68rem',
                  color: 'var(--ink-40)', textDecoration: 'none',
                  marginRight: 12,
                }}
              >↓ Export JSON</a>
              <a
                href={`/api/cases/${c.id}/export?format=text`}
                download
                onClick={e => e.stopPropagation()}
                style={{
                  fontFamily: 'var(--font-mono)', fontSize: '.68rem',
                  color: 'var(--ink-40)', textDecoration: 'none',
                  marginRight: 12,
                }}
              >↓ Export Text</a>
              <button
                className="btn-verify-chain"
                onClick={handleVerifyChain}
                disabled={verifyState.verifying}
              >
                {verifyState.verifying ? 'Verifying…' : '🔐 Verify Integrity'}
              </button>
              {verifyState.msg && (
                <span className={verifyState.valid ? 'chain-valid' : 'chain-invalid'} style={{ marginLeft: 10 }}>
                  {verifyState.msg}
                </span>
              )}
            </div>

          </div>
          <div>
            <div className="expand-col-title">Agent Trace Excerpt</div>
            <div className="expand-trace">
              {c.traceExcerpt.map((line, i) => (
                <div key={i} className={`trace-line${line.isFlag ? ' flag' : ''}`}>
                  {line.text}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Inline SVG helpers ─────────────────────────────────────────────────── */
function LocationIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
    </svg>
  );
}
function CalendarIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
      <line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/>
      <line x1="3" y1="10" x2="21" y2="10"/>
    </svg>
  );
}
function ClockIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
    </svg>
  );
}
