'use client';
/**
 * components/FacilityMap.tsx
 * Progressive enhancement SVG / lightweight map for facility routing.
 * Shows patient marker, facility marker, straight-line connecting path, and approximate location badges.
 */

import React from 'react';
import type { PHC } from '@/lib/types';

interface FacilityMapProps {
  phc: PHC;
  patientLocationName?: string;
  patientCoords?: { lat: number; lng: number };
}

export default function FacilityMap({ phc, patientLocationName = 'Patient Location', patientCoords }: FacilityMapProps) {
  const isApproximate = phc.locationAccuracy && phc.locationAccuracy !== 'exact';
  const accuracyText = phc.locationAccuracy === 'block_centroid'
    ? 'Approximate location (block centroid)'
    : phc.locationAccuracy === 'district_centroid'
    ? 'Approximate location (district centroid)'
    : phc.locationAccuracy === 'exact'
    ? 'Exact coordinates'
    : 'Location data available';

  return (
    <div style={{
      border: '1px solid var(--border-subtle, rgba(0,0,0,0.12))',
      borderRadius: 'var(--radius-sm, 6px)',
      background: 'var(--bg-paper, #FAF7F2)',
      padding: '12px 14px',
      marginTop: '12px',
      fontFamily: 'var(--font-mono, monospace)',
    }}>
      {/* Map Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '.75rem', fontWeight: 600, color: 'var(--ink, #1C2421)' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
          </svg>
          Facility Map Routing
        </div>
        <div style={{
          fontSize: '.62rem',
          padding: '2px 8px',
          borderRadius: 4,
          background: isApproximate ? 'var(--accent-light, #FDF2F0)' : 'var(--primary-light, #EAF4EE)',
          color: isApproximate ? 'var(--accent, #C44D35)' : 'var(--primary, #2D6A4F)',
          border: `1px solid ${isApproximate ? 'var(--accent-border, #F5C6CB)' : 'var(--primary-border, #C3E6CB)'}`,
        }}>
          {accuracyText}
        </div>
      </div>

      {/* Lightweight SVG Visual Map */}
      <div style={{
        height: '110px',
        background: '#0F1F17',
        borderRadius: 4,
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '12px',
      }}>
        <svg width="100%" height="100%" viewBox="0 0 300 80" preserveAspectRatio="xMidYMid meet">
          {/* Grid lines background */}
          <line x1="0" y1="20" x2="300" y2="20" stroke="rgba(255,255,255,0.06)" strokeDasharray="3,3" />
          <line x1="0" y1="40" x2="300" y2="40" stroke="rgba(255,255,255,0.06)" strokeDasharray="3,3" />
          <line x1="0" y1="60" x2="300" y2="60" stroke="rgba(255,255,255,0.06)" strokeDasharray="3,3" />

          {/* Straight line connection */}
          <line
            x1="50" y1="40" x2="250" y2="40"
            stroke="var(--agent-triage, #52B788)"
            strokeWidth="2"
            strokeDasharray={isApproximate ? "6,4" : "none"}
          />

          {/* Distance Label Badge */}
          <rect x="120" y="26" width="60" height="28" rx="4" fill="#1C2421" stroke="var(--agent-triage, #52B788)" strokeWidth="1" />
          <text x="150" y="44" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontFamily="monospace">
            {phc.distance}
          </text>

          {/* Patient Location Marker (Left) */}
          <circle cx="50" cy="40" r="10" fill="var(--accent, #C44D35)" opacity="0.2" />
          <circle cx="50" cy="40" r="5" fill="var(--accent, #C44D35)" />
          <text x="50" y="66" textAnchor="middle" fill="rgba(255,255,255,0.7)" fontSize="9" fontFamily="sans-serif">
            Patient ({patientLocationName})
          </text>

          {/* PHC Facility Marker (Right) */}
          <circle cx="250" cy="40" r="10" fill="var(--primary, #2D6A4F)" opacity="0.2" />
          <circle cx="250" cy="40" r="5" fill="var(--primary, #2D6A4F)" />
          <text x="250" y="66" textAnchor="middle" fill="rgba(255,255,255,0.9)" fontSize="9" fontWeight="bold" fontFamily="sans-serif">
            {phc.name}
          </text>
        </svg>
      </div>

      {/* Accessible Text Fallback */}
      <div style={{ marginTop: '8px', fontSize: '.68rem', color: 'var(--ink-60, #555)', lineHeight: 1.5 }}>
        <div><strong>Straight-line Distance:</strong> {phc.distance} from {patientLocationName} to {phc.name} ({phc.ward}).</div>
        {phc.alternatives && phc.alternatives.length > 0 && (
          <div style={{ marginTop: '4px' }}>
            <strong>Alternatives:</strong> {phc.alternatives.map(a => `${a.name} (${a.distance})`).join(' · ')}
          </div>
        )}
      </div>
    </div>
  );
}
