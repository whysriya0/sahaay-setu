'use strict';
/**
 * live-triage.js — Powers the /live split-screen call simulator.
 * Reads CONVERSATION_TURNS, AGENT_EVENTS, PHC_RESULT from mock-data.js.
 */

/* ── State ────────────────────────────────────────────────── */
let callActive    = false;
let callStartTime = null;
let timerInterval = null;
let demoTimeouts  = [];

/* ── DOM refs (grabbed on DOMContentLoaded) ───────────────── */
let timerEl, statusEl, waveformEl, transcriptEl, tracBodyEl,
    startBtn, endBtn, traceStatusDot, traceStatusTxt;

/* ── Helpers ──────────────────────────────────────────────── */
function padZ(n)       { return String(n).padStart(2, '0'); }
function elapsed()     { return Date.now() - callStartTime; }
function fmtMs(ms)     { const s = Math.floor(ms/1000); return `${padZ(Math.floor(s/60))}:${padZ(s%60)}`; }

function chipClass(agent) {
  return { triage: 'chip-triage', verification: 'chip-verify', routing: 'chip-routing', followup: 'chip-followup' }[agent] || 'chip-triage';
}
function agentLabel(agent) {
  return { triage: 'Triage', verification: 'Verification', routing: 'Routing', followup: 'Follow-up' }[agent] || agent;
}

/* ── Call control ─────────────────────────────────────────── */
function startCall() {
  if (callActive) return;
  callActive    = true;
  callStartTime = Date.now();

  /* Reset display */
  transcriptEl.innerHTML = '';
  tracBodyEl.innerHTML   = '';
  timerEl.textContent    = '00:00';
  timerEl.style.opacity  = '1';

  /* UI state */
  startBtn.disabled    = true;
  endBtn.disabled      = false;
  statusEl.textContent = 'Connected';
  waveformEl.classList.add('active');

  traceStatusDot.classList.remove('idle');
  traceStatusTxt.textContent = 'RUNNING';
  traceStatusTxt.style.color  = 'var(--agent-triage)';

  /* Timer */
  timerInterval = setInterval(() => {
    timerEl.textContent = fmtMs(elapsed());
  }, 500);

  /* Schedule conversation turns */
  CONVERSATION_TURNS.forEach(turn => {
    demoTimeouts.push(setTimeout(() => appendTurn(turn), turn.delay));
  });

  /* Schedule agent events */
  AGENT_EVENTS.forEach(event => {
    demoTimeouts.push(setTimeout(() => appendAgentEvent(event), event.delay));
  });

  /* Auto-finish after last event + grace */
  const lastDelay = Math.max(...AGENT_EVENTS.map(e => e.delay)) + 3500;
  demoTimeouts.push(setTimeout(() => finishCall(), lastDelay));
}

function endCall() {
  demoTimeouts.forEach(id => clearTimeout(id));
  demoTimeouts = [];
  clearInterval(timerInterval);
  callActive = false;

  waveformEl.classList.remove('active');
  startBtn.disabled    = false;
  endBtn.disabled      = true;
  statusEl.textContent = 'Call ended';

  traceStatusDot.classList.add('idle');
  traceStatusTxt.textContent = 'IDLE';
  traceStatusTxt.style.color  = 'rgba(255,255,255,.3)';
}

function finishCall() {
  clearInterval(timerInterval);
  callActive = false;
  waveformEl.classList.remove('active');
  startBtn.disabled    = false;
  endBtn.disabled      = true;
  statusEl.textContent = 'Call complete';

  traceStatusDot.classList.add('idle');
  traceStatusTxt.textContent = 'COMPLETE';
  traceStatusTxt.style.color  = 'var(--agent-followup)';
}

/* ── Conversation rendering ───────────────────────────────── */
function appendTurn(turn) {
  const div = document.createElement('div');
  div.className = `turn turn-${turn.role}`;

  const label = turn.role === 'patient' ? 'Patient' : 'Sahaay-Setu AI';
  div.innerHTML = `
    <div class="turn-role">${label}</div>
    <div class="turn-bubble"><span class="${turn.role === 'patient' ? 'hindi' : ''}">${turn.hindi}</span></div>
    <div class="turn-subtitle">${turn.english}</div>
  `;

  transcriptEl.appendChild(div);
  // Double RAF ensures the element is in the DOM before adding .visible
  requestAnimationFrame(() => requestAnimationFrame(() => div.classList.add('visible')));
  setTimeout(() => scrollBottom(transcriptEl), 60);
}

/* ── Agent event rendering ────────────────────────────────── */
function appendAgentEvent(event) {
  const div = document.createElement('div');
  div.className = 'trace-event' + (event.isContradiction ? ' contradiction' : '');

  const actionCls = event.isContradiction ? 'trace-action contra' : 'trace-action';
  const prefix    = event.isContradiction
    ? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="display:inline;vertical-align:-2px;margin-right:4px"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/></svg>`
    : '';

  div.innerHTML = `
    <div class="trace-ts">${event.ts}</div>
    <div class="trace-content">
      <div class="agent-chip ${chipClass(event.agent)}">${agentLabel(event.agent)}</div>
      <div class="${actionCls}">${prefix}${event.action}</div>
      ${event.detail ? `<div class="trace-detail">${event.detail.replace(/\n/g,'<br>')}</div>` : ''}
    </div>
  `;

  tracBodyEl.appendChild(div);
  requestAnimationFrame(() => requestAnimationFrame(() => div.classList.add('visible')));
  setTimeout(() => scrollBottom(tracBodyEl), 60);

  if (event.isPHC) {
    setTimeout(() => renderPHCCard(), 700);
  }
}

function renderPHCCard() {
  const card = document.createElement('div');
  card.className = 'phc-card';

  const stockRows = PHC_RESULT.stock.map(s => `
    <div class="phc-stock-row">
      <span class="stock-name">${s.name}</span>
      <span class="stock-ok">${s.status}</span>
    </div>
  `).join('');

  card.innerHTML = `
    <div class="phc-header-row">
      <svg class="phc-pin-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
      <div>
        <div class="phc-name">${PHC_RESULT.name}</div>
        <div class="phc-dist">${PHC_RESULT.distance} away · ${PHC_RESULT.ward}</div>
      </div>
    </div>
    <div class="phc-divider"></div>
    ${stockRows}
    <div class="phc-map-stub">[ map pin — lat 26.1197° N, lng 85.3910° E · P4 will render live map ]</div>
  `;

  tracBodyEl.appendChild(card);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    card.classList.add('visible');
    scrollBottom(tracBodyEl);
  }));
}

function scrollBottom(el) {
  el.scrollTop = el.scrollHeight;
}

/* ── Keypad animation (landing page helper, exported via window) ─────────── */
function initKeypadAnimation() {
  const display = document.getElementById('keypad-display');
  const label   = document.getElementById('keypad-label');
  if (!display) return;

  const NUMBER = '08080808';
  let pos = 0, phase = 'typing'; // typing | missed | callback | reset

  function tick() {
    if (phase === 'typing') {
      if (pos < NUMBER.length) {
        display.textContent += NUMBER[pos++];
        setTimeout(tick, 250 + Math.random() * 180);
      } else {
        phase = 'missed';
        setTimeout(tick, 800);
      }
    } else if (phase === 'missed') {
      display.textContent = '';
      if (label) label.textContent = 'missed call sent ✓';
      phase = 'callback';
      setTimeout(tick, 1400);
    } else if (phase === 'callback') {
      if (label) label.textContent = 'sahaay-setu calling back…';
      display.textContent = 'SAHAAY';
      phase = 'reset';
      setTimeout(tick, 2200);
    } else {
      display.textContent = '';
      if (label) label.textContent = 'dial a number';
      pos = 0; phase = 'typing';
      setTimeout(tick, 1200);
    }
  }

  setTimeout(tick, 800);
}

/* ── Init ─────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  timerEl        = document.getElementById('call-timer');
  statusEl       = document.getElementById('call-status');
  waveformEl     = document.getElementById('waveform');
  transcriptEl   = document.getElementById('transcript');
  tracBodyEl     = document.getElementById('trace-body');
  startBtn       = document.getElementById('btn-start');
  endBtn         = document.getElementById('btn-end');
  traceStatusDot = document.getElementById('trace-status-dot');
  traceStatusTxt = document.getElementById('trace-status-txt');

  if (startBtn) startBtn.addEventListener('click', startCall);
  if (endBtn)   { endBtn.addEventListener('click', endCall); endBtn.disabled = true; }

  /* Intersection-based fade-up for any .fade-up elements on the page */
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); obs.unobserve(e.target); } });
  }, { threshold: 0.12 });
  document.querySelectorAll('.fade-up').forEach(el => obs.observe(el));

  /* Keypad (only present on landing page) */
  initKeypadAnimation();
});
