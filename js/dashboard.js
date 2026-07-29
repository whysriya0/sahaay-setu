'use strict';
/**
 * dashboard.js — Powers the ASHA Case Board (/asha.html).
 * Reads MOCK_CASES from mock-data.js.
 */

/* ── State ────────────────────────────────────────────────── */
let currentFilter  = 'all';    // 'all' | 'urgent' | 'moderate' | 'routine'
let flaggedOnly    = false;
let expandedCardId = null;

/* ── Urgency helpers ──────────────────────────────────────── */
function urgencyLabel(u) {
  return { urgent: 'Urgent', moderate: 'Moderate', routine: 'Routine' }[u] || u;
}
function urgencyIcon(u) {
  const icons = {
    urgent:   `<svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4m0 4h.01"/></svg>`,
    moderate: `<svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12" stroke="white" stroke-width="2"/><line x1="12" y1="16" x2="12.01" y2="16" stroke="white" stroke-width="2"/></svg>`,
    routine:  `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>`,
  };
  return icons[u] || '';
}

function callbackStr(hours) {
  if (hours < 2)  return `callback in ${Math.round(hours * 60)}m`;
  if (hours < 48) return `callback in ${hours}h`;
  return 'callback scheduled';
}

/* ── Render urgency summary tiles ─────────────────────────── */
function renderSummary() {
  const counts = { urgent: 0, moderate: 0, routine: 0 };
  MOCK_CASES.forEach(c => counts[c.urgency]++);

  ['urgent','moderate','routine'].forEach(u => {
    const el = document.getElementById(`tile-${u}`);
    if (el) el.textContent = counts[u];
  });
}

/* ── Filter logic ─────────────────────────────────────────── */
function filteredCases() {
  return MOCK_CASES.filter(c => {
    const urgMatch  = currentFilter === 'all' || c.urgency === currentFilter;
    const flagMatch = !flaggedOnly || c.flagged;
    return urgMatch && flagMatch;
  });
}

/* ── Card HTML builder ────────────────────────────────────── */
function buildCardHTML(c) {
  const traceLinesHTML = c.traceExcerpt.map(l =>
    `<div class="trace-line${l.isFlag ? ' flag' : ''}">${l.text}</div>`
  ).join('');

  const flagBadge = c.flagged
    ? `<span class="badge badge-flagged">
         <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/></svg>
         Flagged — needs review
       </span>`
    : `<span class="badge badge-verified">
         <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
         Verified by agent
       </span>`;

  return `
    <div class="case-header">
      <div>
        <div class="case-id">${c.id}</div>
        <div style="font-family:var(--font-mono);font-size:.62rem;color:var(--ink-40);margin-top:2px;">${c.callTime}</div>
      </div>
      <div class="case-patient">
        <div class="case-patient-name">${c.patientName}, ${c.age}</div>
        <div class="case-patient-loc">${c.village} · ${c.district}</div>
      </div>
      <div>
        <div class="case-complaint">${c.chiefComplaint}</div>
        <div class="case-complaint-hi">${c.chiefComplaintHi}</div>
      </div>
      <div class="case-meta-col">
        <span class="badge badge-${c.urgency}">${urgencyIcon(c.urgency)} ${urgencyLabel(c.urgency)}</span>
        ${flagBadge}
        <div class="case-callback">${callbackStr(c.callbackHours)}</div>
      </div>
    </div>

    <div class="case-expand">
      <div>
        <div class="expand-col-title">Case Summary</div>
        <div class="expand-field">
          <div class="expand-key">Summary</div>
          <div class="expand-val">${c.caseSummary}</div>
        </div>
        <div class="expand-field">
          <div class="expand-key">Symptoms</div>
          <div class="expand-val">${c.symptoms}</div>
        </div>
        <div class="expand-field">
          <div class="expand-key">Duration</div>
          <div class="expand-val">${c.duration}</div>
        </div>
        <div class="expand-field">
          <div class="expand-key">Routed to</div>
          <div class="expand-val">${c.phcName} <span style="color:var(--ink-40);font-size:.8em">(${c.phcDistance})</span></div>
        </div>
        ${c.flagged ? `<div class="expand-field"><div class="expand-key" style="color:var(--accent)">Flag reason</div><div class="expand-val" style="color:var(--accent)">${c.flagReason}</div></div>` : ''}
      </div>
      <div>
        <div class="expand-col-title">Agent Trace Excerpt</div>
        <div class="expand-trace">${traceLinesHTML}</div>
      </div>
    </div>
  `;
}

/* ── Render cases list ────────────────────────────────────── */
function renderCases() {
  const list = document.getElementById('cases-list');
  if (!list) return;

  const cases = filteredCases();

  if (cases.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon-wrap">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
        </div>
        <div class="empty-title">No cases match this filter</div>
        <div class="empty-sub">Try switching to "All" or disabling the flagged-only toggle</div>
      </div>
    `;
    return;
  }

  list.innerHTML = cases.map(c => `
    <div class="case-card urgency-${c.urgency}${expandedCardId === c.id ? ' expanded' : ''}" data-id="${c.id}" role="button" tabindex="0" aria-expanded="${expandedCardId === c.id}">
      ${buildCardHTML(c)}
    </div>
  `).join('');

  /* Attach click listeners */
  list.querySelectorAll('.case-card').forEach(card => {
    card.addEventListener('click', () => toggleCard(card.dataset.id));
    card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') toggleCard(card.dataset.id); });
  });
}

function toggleCard(id) {
  expandedCardId = expandedCardId === id ? null : id;
  renderCases();
  if (expandedCardId) {
    const el = document.querySelector(`[data-id="${expandedCardId}"]`);
    if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
  }
}

/* ── Filter tab listeners ─────────────────────────────────── */
function initFilters() {
  /* Urgency tabs */
  document.querySelectorAll('.filter-tab[data-filter]').forEach(tab => {
    tab.addEventListener('click', () => {
      currentFilter = tab.dataset.filter;
      document.querySelectorAll('.filter-tab[data-filter]').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      expandedCardId = null;
      renderCases();
    });
  });

  /* Urgency tile shortcuts */
  ['urgent','moderate','routine'].forEach(u => {
    const tile = document.getElementById(`tile-${u}-btn`);
    if (tile) tile.addEventListener('click', () => {
      currentFilter = u;
      document.querySelectorAll('.filter-tab[data-filter]').forEach(t => {
        t.classList.toggle('active', t.dataset.filter === u);
      });
      expandedCardId = null;
      renderCases();
    });
  });

  /* Flagged toggle */
  const toggleEl = document.getElementById('flag-toggle');
  const toggleSw = document.getElementById('toggle-sw');
  if (toggleEl) {
    toggleEl.addEventListener('click', () => {
      flaggedOnly = !flaggedOnly;
      if (toggleSw) toggleSw.classList.toggle('on', flaggedOnly);
      expandedCardId = null;
      renderCases();
    });
  }
}

/* ── Live clock ───────────────────────────────────────────── */
function initClock() {
  const el = document.getElementById('dash-clock');
  if (!el) return;
  function tick() {
    const now = new Date();
    el.textContent = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }) + ' IST';
  }
  tick();
  setInterval(tick, 30000);
}

/* ── Fade-up observer ─────────────────────────────────────── */
function initFadeUp() {
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); obs.unobserve(e.target); } });
  }, { threshold: 0.1 });
  document.querySelectorAll('.fade-up').forEach(el => obs.observe(el));
}

/* ── Init ─────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  renderSummary();
  renderCases();
  initFilters();
  initClock();
  initFadeUp();
});
