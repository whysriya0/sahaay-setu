'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Navbar from '@/components/Navbar';

export default function Home() {
  const [keypadPhase, setKeypadPhase] = useState<'typing' | 'missed' | 'callback' | 'reset'>('typing');
  const [displayTxt, setDisplayTxt] = useState('');

  // Keypad animation logic
  useEffect(() => {
    const NUMBER = '08080808';
    let pos = 0;
    let phase = 'typing';
    let txt = '';
    let timeoutId: NodeJS.Timeout;

    function tick() {
      if (phase === 'typing') {
        if (pos < NUMBER.length) {
          txt += NUMBER[pos++];
          setDisplayTxt(txt);
          timeoutId = setTimeout(tick, 260 + Math.random() * 160);
        } else {
          phase = 'missed';
          setKeypadPhase('missed');
          timeoutId = setTimeout(tick, 700);
        }
      } else if (phase === 'missed') {
        setDisplayTxt('');
        phase = 'callback';
        setKeypadPhase('callback');
        timeoutId = setTimeout(tick, 1300);
      } else if (phase === 'callback') {
        setDisplayTxt('SAHAAY');
        phase = 'reset';
        setKeypadPhase('reset');
        timeoutId = setTimeout(tick, 2000);
      } else {
        setDisplayTxt('');
        pos = 0;
        txt = '';
        phase = 'typing';
        setKeypadPhase('typing');
        timeoutId = setTimeout(tick, 1000);
      }
    }
    timeoutId = setTimeout(tick, 600);
    return () => clearTimeout(timeoutId);
  }, []);

  return (
    <>
      <Navbar />
      
      {/* ── Hero ───────────────────────────────────────────────── */}
      <section className="hero" aria-labelledby="hero-heading" style={{ padding: '80px 0 72px' }}>
        <div className="container">
          <div className="hero-inner">
            {/* Left: copy */}
            <div className="hero-text">
              <div className="hero-kicker" aria-hidden="true">
                <span className="hero-kicker-line"></span>
                01 — Sahaay-Setu
              </div>
              <h1 className="display-xl hero-headline" id="hero-heading">
                Healthcare that answers<br />
                <em style={{ fontStyle: 'italic', color: 'var(--primary)' }}>a missed call.</em>
              </h1>
              <p className="hero-sub">
                Over 400 million Indians use feature phones without internet access.
                Sahaay-Setu lets any one of them trigger a free missed call —
                an AI health agent calls back in their language, triages symptoms,
                catches contradictions, and routes them to care.
              </p>
              <div className="hero-cta">
                <div className="btn-ring-wrap" aria-hidden="true">
                  <Link href="/live" className="btn btn-accent btn-lg" id="cta-watch-demo" style={{ borderRadius: 50 }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                    Watch live triage&nbsp;→
                  </Link>
                </div>
                <Link href="/asha" className="btn btn-outline" id="cta-dashboard">
                  ASHA Dashboard
                </Link>
              </div>
            </div>

            {/* Right: feature-phone keypad illustration */}
            <div className="keypad-wrapper" aria-hidden="true">
              <div style={{ position: 'relative', width: '100%', maxWidth: 280, margin: '0 auto' }}>
                <div className="keypad-missed-badge">web dialer simulator ↗</div>
                <div className="keypad-frame">

                  <div className="keypad-screen">
                    <div className="keypad-display-row" id="keypad-display">{displayTxt}</div>
                    <div className="keypad-screen-label" id="keypad-label">
                      {keypadPhase === 'typing' || keypadPhase === 'reset' ? 'dial a number' : ''}
                      {keypadPhase === 'missed' ? 'missed call sent ✓' : ''}
                      {keypadPhase === 'callback' ? 'sahaay-setu calling back…' : ''}
                    </div>
                  </div>
                  <div className="keypad-grid">
                    <div className="key"><div className="key-d">1</div><div className="key-a">&nbsp;</div></div>
                    <div className="key"><div className="key-d">2</div><div className="key-a">ABC</div></div>
                    <div className="key"><div className="key-d">3</div><div className="key-d">DEF</div></div>
                    <div className="key"><div className="key-d">4</div><div className="key-a">GHI</div></div>
                    <div className="key"><div className="key-d">5</div><div className="key-a">JKL</div></div>
                    <div className="key"><div className="key-d">6</div><div className="key-a">MNO</div></div>
                    <div className="key"><div className="key-d">7</div><div className="key-a">PQRS</div></div>
                    <div className="key"><div className="key-d">8</div><div className="key-a">TUV</div></div>
                    <div className="key"><div className="key-d">9</div><div className="key-a">WXYZ</div></div>
                    <div className="key key-call" id="key-call">
                      <div className="key-d">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }}><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.86 9.5a19.79 19.79 0 01-3.07-8.67A2 2 0 012.75 2.69h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L6.91 9.4a16 16 0 006.29 6.29l1.17-1.17a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z"/></svg>
                        CALL
                      </div>
                    </div>
                    <div className="key key-end">
                      <div className="key-d" style={{ color: '#ff8080' }}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" style={{ display: 'inline', verticalAlign: '-2px' }}><path d="M10.68 13.31a16 16 0 003.41 2.6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7 2 2 0 011.72 2v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 1 1 0 00-.32-.1M2 2l20 20"/></svg>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── How it works ───────────────────────────────────────── */}
      <section className="section section-alt" aria-labelledby="how-heading">
        <div className="container">
          <div className="section-index" aria-hidden="true">02 — How it works</div>
          <h2 className="display-lg fade-up visible" id="how-heading" style={{ marginBottom: 48 }}>
            Four steps. Zero internet. Zero smartphone app required.
          </h2>
          <div className="steps-strip stagger fade-up visible" style={{ position: 'relative' }}>
            <div className="steps-connector" aria-hidden="true"></div>

            <div className="step">
              <div className="step-num" aria-hidden="true">01</div>
              <div className="step-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.86 9.5 19.79 19.79 0 01.77 4.87 2 2 0 012.75 2.69h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L6.91 9.4a16 16 0 006.29 6.29l1.17-1.17a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z"/></svg>
              </div>
              <div className="step-label">Missed call</div>
              <p className="step-desc">Patient dials the Sahaay-Setu toll-free line from any 2G feature phone. The call drops immediately at ₹0 charge.</p>
            </div>

            <div className="step">
              <div className="step-num" aria-hidden="true">02</div>
              <div className="step-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 2a3 3 0 0 1 3 3v7a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
              </div>
              <div className="step-label">AI calls back in voice</div>
              <p className="step-desc">Triage Agent places an automated voice callback in seconds, conducting a structured interview in Hindi or English.</p>
            </div>

            <div className="step">
              <div className="step-num" aria-hidden="true">03</div>
              <div className="step-icon" aria-hidden="true" style={{ background: 'var(--accent-light)', borderColor: 'var(--accent-border)', color: 'var(--accent)' }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
              </div>
              <div className="step-label">Verify &amp; route</div>
              <p className="step-desc">Verification Agent cross-examines answers for timeline conflicts. Routing Agent matches nearest PHC with medicines in stock.</p>
            </div>

            <div className="step">
              <div className="step-num" aria-hidden="true">04</div>
              <div className="step-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
              </div>
              <div className="step-label">ASHA worker follows up</div>
              <p className="step-desc">Local ASHA worker receives a structured case card with urgency triage level and 48-hour callback countdown.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── 4 Competitive Moats Grid ─────────────────────────────── */}
      <section className="section" style={{ background: 'white', borderTop: 'var(--border)', borderBottom: 'var(--border)' }}>
        <div className="container">
          <div className="section-index" aria-hidden="true">02 — Competitive Architecture</div>
          <h2 className="display-lg fade-up visible" style={{ marginBottom: 12 }}>Four moats no incumbent can replicate.</h2>
          <p className="fade-up visible" style={{ color: 'var(--ink-60)', fontSize: '1rem', marginBottom: 36, maxWidth: 640, lineHeight: 1.6 }}>
            Ada and eSanjeevani only hear self-reported words. Sahaay-Setu turns the phone call itself into a diagnostic, epidemiological, and tamper-evident health sensor.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 20 }}>
            <div style={{ background: 'var(--bg-paper)', border: 'var(--border)', borderRadius: 'var(--radius)', padding: 24 }}>
              <div style={{ fontSize: '1.6rem', marginBottom: 12 }}>🎙️</div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 8, color: 'var(--ink)' }}>Acoustic Vitals</h3>
              <p style={{ fontSize: '.84rem', color: 'var(--ink-60)', lineHeight: 1.6 }}>
                Passive extraction of speech-pause ratios, speaking tempo, and cough spikes from the raw call audio. <strong>Monotonic safety property:</strong> can only raise urgency.
              </p>
            </div>

            <div style={{ background: 'var(--bg-paper)', border: 'var(--border)', borderRadius: 'var(--radius)', padding: 24 }}>
              <div style={{ fontSize: '1.6rem', marginBottom: 12 }}>🗺️</div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 8, color: 'var(--ink)' }}>Outbreak Cluster Radar</h3>
              <p style={{ fontSize: '.84rem', color: 'var(--ink-60)', lineHeight: 1.6 }}>
                DBSCAN spatial-temporal clustering over village call streams. Detects emerging fever clusters and feeds population context back into individual triage scoring.
              </p>
            </div>

            <div style={{ background: 'var(--bg-paper)', border: 'var(--border)', borderRadius: 'var(--radius)', padding: 24 }}>
              <div style={{ fontSize: '1.6rem', marginBottom: 12 }}>🔐</div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 8, color: 'var(--ink)' }}>SHA-256 Audit Ledger</h3>
              <p style={{ fontSize: '.84rem', color: 'var(--ink-60)', lineHeight: 1.6 }}>
                Cryptographic hash-chain over every agent decision from genesis (<code style={{ fontSize: '.75rem' }}>000...000</code>). Gives health departments a tamper-evident audit trail for AI decisions.
              </p>
            </div>

            <div style={{ background: 'var(--bg-paper)', border: 'var(--border)', borderRadius: 'var(--radius)', padding: 24 }}>
              <div style={{ fontSize: '1.6rem', marginBottom: 12 }}>🏥</div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 8, color: 'var(--ink)' }}>Stock-Aware PHC Match</h3>
              <p style={{ fontSize: '.84rem', color: 'var(--ink-60)', lineHeight: 1.6 }}>
                Haversine distance math matching patient villages against 15+ Bihar PHCs with live medicine stock verification (Dengue NS1, ORS, Paracetamol, Lab).
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Agent Chain ─────────────────────────────────────────── */}
      <section className="section" aria-labelledby="agents-heading">
        <div className="container">
          <div className="section-index" aria-hidden="true">03 — The agent chain</div>

          <h2 className="display-lg fade-up visible" id="agents-heading" style={{ marginBottom: 16 }}>Four agents. One clinical pipeline.</h2>
          <p className="fade-up visible" style={{ color: 'var(--ink-60)', fontSize: '1rem', marginBottom: 40, maxWidth: 620, lineHeight: 1.7 }}>
            Every call flows through an automated multi-agent architecture. The Verification Agent actively cross-examines history to catch inconsistencies before routing.
          </p>

          <div className="agent-chain fade-up visible" role="region" aria-label="Multi-agent pipeline steps">
            <div className="agent-node-wrap">
              <div className="agent-node">
                <div className="agent-node-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 2a3 3 0 0 1 3 3v7a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/></svg></div>
                <div className="agent-node-name">1. Triage Agent</div>
                <div className="agent-node-desc">Conducts structured 6-question symptom interview in Hindi or English.</div>
                <div className="agent-node-badge badge-primary">Symptom Interview</div>
              </div>
            </div>

            <div className="agent-node-wrap">
              <div className="agent-node hl">
                <div className="agent-node-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg></div>
                <div className="agent-node-name">2. Verification Agent</div>
                <div className="agent-node-desc">Cross-examines patient history. Flags timeline conflicts before referral.</div>
                <div className="agent-node-badge badge-accent">⚑ Contradiction Shield</div>
              </div>
            </div>

            <div className="agent-node-wrap">
              <div className="agent-node">
                <div className="agent-node-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg></div>
                <div className="agent-node-name">3. Routing Agent</div>
                <div className="agent-node-desc">Haversine distance math matching nearest Bihar PHC with stock.</div>
                <div className="agent-node-badge badge-primary">Haversine Facility Match</div>
              </div>
            </div>

            <div className="agent-node-wrap">
              <div className="agent-node">
                <div className="agent-node-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></div>
                <div className="agent-node-name">4. Follow-up Agent</div>
                <div className="agent-node-desc">Drafts ASHA case cards &amp; schedules automated 48-hour callback watchdogs.</div>
                <div className="agent-node-badge badge-primary">ASHA Case Card &amp; Timer</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Stats band ─────────────────────────────────────────── */}
      <section className="stats-band" aria-labelledby="stats-heading">
        <h2 className="sr-only" id="stats-heading">Key numbers</h2>
        <div className="container">
          <div className="stats-grid">
            <div className="stat-item fade-up visible">
              <div className="stat-num">400M+</div>
              <div className="stat-label">Feature-phone users covered</div>
            </div>
            <div className="stat-item fade-up visible">
              <div className="stat-num">₹0</div>
              <div className="stat-label">Per-patient LLM token cost</div>
            </div>
            <div className="stat-item fade-up visible">
              <div className="stat-num">1.4s</div>
              <div className="stat-label">Median pipeline latency</div>
            </div>
          </div>
        </div>
      </section>


      {/* ── Footer ─────────────────────────────────────────────── */}
      <footer className="footer" role="contentinfo">
        <div className="container">
          <div className="footer-inner">
            <div className="footer-limits">
              <strong>Honest limitations:</strong> Feature-phone callback is simulated in-browser. Production integrates via Twilio/Exotel PSTN gateways. PHC inventory & coordinates use Bihar block centroids (ABDM Logistics API integration planned). AI triage is a decision-support tool, not a replacement for clinical diagnosis. 
            </div>
            <div className="footer-team">
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: '.95rem', marginBottom: 4 }}>Team Sahaay</div>
              <div>Built for Hackathon · 2026</div>
              <div style={{ marginTop: 8, color: 'var(--ink-20)' }}>Sahaay-Setu · Rural AI Health Triage</div>
            </div>

          </div>
        </div>
      </footer>
    </>
  );
}
