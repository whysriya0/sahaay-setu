'use client';
import { useState, useEffect } from 'react';

import Link from 'next/link';
import { usePathname } from 'next/navigation';


export default function Navbar() {
  const path = usePathname();
  const isLive = path === '/live';
  const isAsha = path === '/asha';

  const [healthStatus, setHealthStatus] = useState<'healthy' | 'degraded' | 'offline' | 'checking'>('checking');

  useEffect(() => {
    fetch('/healthz')
      .then(res => res.json())
      .then(data => {
        setHealthStatus(data.status === 'healthy' ? 'healthy' : 'degraded');
      })
      .catch(() => {
        setHealthStatus('offline');
      });
  }, []);

  const pillText = {
    checking: 'CONNECTING...',
    healthy: 'HEALTHY',
    degraded: 'DEGRADED',
    offline: 'OFFLINE'
  }[healthStatus];

  const pillBg = {
    checking: 'rgba(255,255,255,0.08)',
    healthy: 'rgba(46,125,50,0.15)',
    degraded: 'rgba(237,108,2,0.15)',
    offline: 'rgba(211,47,47,0.15)'
  }[healthStatus];

  const dotColor = {
    checking: '#ccc',
    healthy: '#4caf50',
    degraded: '#ff9800',
    offline: '#f44336'
  }[healthStatus];

  return (
    <>
      <nav className="navbar" role="navigation" aria-label="Main navigation">
        <div className="navbar-inner">
          <Link href="/" className="navbar-logo" aria-label="Sahaay-Setu home">
            <div className="logo-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round">
                <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.86 9.5 19.79 19.79 0 01.77 4.87 2 2 0 012.75 2.69h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L6.91 9.4a16 16 0 006.29 6.29l1.17-1.17a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z" />
              </svg>
            </div>
            <div className="logo-words">
              <span className="logo-name">Sahaay-Setu</span>
              <span className="logo-sub">Rural AI Health Triage</span>
            </div>
          </Link>

          <div className="navbar-nav">
            <Link href="/"     className={`nav-link${path === '/' ? ' active' : ''}`}>Home</Link>
            <Link href="/live" className={`nav-link${isLive ? ' active' : ''}`} aria-current={isLive ? 'page' : undefined}>Live Triage</Link>
            <Link href="/asha" className={`nav-link${isAsha ? ' active' : ''}`} aria-current={isAsha ? 'page' : undefined}>ASHA Dashboard</Link>
            <div className="live-pill" style={{ background: pillBg, display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 12, fontSize: '.68rem', fontWeight: 600, color: 'var(--ink)' }}>
              <span className="live-dot" style={{ background: dotColor, width: 6, height: 6, borderRadius: '50%', display: 'inline-block' }} aria-hidden="true" />
              {pillText}
            </div>
          </div>
        </div>
      </nav>
      {healthStatus === 'offline' && (
        <div style={{
          background: 'rgba(211,47,47,0.95)',
          color: 'white',
          padding: '8px 24px',
          textAlign: 'center',
          fontSize: '.78rem',
          fontFamily: 'var(--font-mono)',
          fontWeight: 500,
          zIndex: 1000,
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
        }}>
          <span>⚠️ Live backend offline — use mock demo:</span>
          <a href="https://sahaay-setu.vercel.app/live?demo=mock" target="_blank" rel="noopener noreferrer" style={{ color: 'white', textDecoration: 'underline', fontWeight: 700 }}>
            sahaay-setu.vercel.app/live?demo=mock
          </a>
        </div>
      )}
    </>
  );


}
