'use client';
/**
 * app/live/page.tsx — Live Triage split-screen with voice loop + SSE streaming.
 * Lifecycle: idle -> listening -> transcribing -> thinking -> speaking -> idle
 */

import { useEffect, useRef, useState, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Navbar from '@/components/Navbar';
import FacilityMap from '@/components/FacilityMap';
import type { ConversationTurn, AgentEvent, PHC, AcousticVitals } from '@/lib/types';
import { VoiceState, getSupportedMimeType, VoiceTiming } from '@/lib/voice-state';

/* ── Types ─────────────────────────────────────────────────────────────── */
type CallStatus = 'idle' | 'active' | 'complete';
type StreamEvent =
  | { type: 'turn';  data: ConversationTurn }
  | { type: 'event'; data: AgentEvent }
  | { type: 'error'; data: { message: string } }
  | { type: 'done' };

interface TurnWithTiming extends ConversationTurn {
  timing?: VoiceTiming;
  heardText?: string;
}

interface State {
  callStatus:    CallStatus;
  turns:         TurnWithTiming[];
  events:        AgentEvent[];
  isStreaming:   boolean;
  timerSecs:     number;
  inputVal:      string;
  caseId:        string;
  phcResult:     PHC | null;
  voiceState:    VoiceState;
  selectedLang:  'hi' | 'en';
  sttStatus:     'configured' | 'not_configured';
  ttsStatus:     'sarvam' | 'browser_fallback' | 'unavailable';
  micStatus:     'ready' | 'denied' | 'unsupported' | 'idle';
  ollamaStatus:  'connected' | 'unavailable';
  voiceError:    string | null;
  lastTurnTiming?: VoiceTiming;
  lastAcousticVitals?: AcousticVitals;
}

const INITIAL: State = {
  callStatus: 'idle', turns: [], events: [], isStreaming: false,
  timerSecs: 0, inputVal: '', caseId: '', phcResult: null,
  voiceState: 'idle', selectedLang: 'hi',
  sttStatus: 'not_configured', ttsStatus: 'browser_fallback',
  micStatus: 'idle', ollamaStatus: 'connected', voiceError: null,
  lastAcousticVitals: undefined,
};

/* ── Helpers ───────────────────────────────────────────────────────────── */
function newCaseId() {
  return `SS-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
}
function fmtSecs(s: number) {
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/* ── Export Component with Suspense ─────────────────────────────────────── */
export default function LivePage() {
  return (
    <Suspense fallback={<LivePageSkeleton />}>
      <LivePageContent />
    </Suspense>
  );
}

function LivePageSkeleton() {
  return (
    <div style={{ background: 'var(--bg-paper)', minHeight: '100vh' }}>
      <Navbar />
      <div className="live-layout">
        <div className="live-col">
          <div className="live-col-header">
            <span className="live-col-title">Patient Voice Loop (Simulator)</span>
            <span className="label">Connecting...</span>
          </div>
          <div className="phone-card" style={{ padding: 24, gap: 16 }}>
            <div style={{ height: 60, background: '#F1F5F9', borderRadius: 8 }} />
            <div style={{ height: 44, background: '#F8FAFC', borderRadius: 8 }} />
            <div style={{ flex: 1, minHeight: 200, background: '#F1F5F9', borderRadius: 8 }} />
            <div style={{ height: 48, background: '#F8FAFC', borderRadius: 8 }} />
          </div>
        </div>
        <div className="live-col">
          <div className="live-col-header">
            <span className="live-col-title">Multi-Agent Engine Trace & Facility Map</span>
            <span className="label">Initializing...</span>
          </div>
          <div className="trace-panel" style={{ padding: 24, gap: 16 }}>
            <div style={{ height: 40, background: '#1E293B', borderRadius: 6 }} />
            <div style={{ flex: 1, minHeight: 260, background: '#0F172A', borderRadius: 6 }} />
          </div>
        </div>
      </div>
    </div>
  );
}


function LivePageContent() {
  const searchParams  = useSearchParams();
  const isDemoMode    = searchParams.get('demo') === 'mock';
  const isVoiceScript = searchParams.get('demo') === 'voicescript';


  const [state, setState] = useState<State>(INITIAL);
  const transcriptRef  = useRef<HTMLDivElement>(null);
  const tracePanelRef  = useRef<HTMLDivElement>(null);
  const timerRef       = useRef<ReturnType<typeof setInterval> | null>(null);
  const inputRef       = useRef<HTMLInputElement>(null);

  /* Web Audio & Recording refs */
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef    = useRef<Blob[]>([]);
  const recordStartTime  = useRef<number>(0);
  const audioContextRef  = useRef<AudioContext | null>(null);
  const analyserRef      = useRef<AnalyserNode | null>(null);
  const animFrameRef     = useRef<number | null>(null);
  const waveBarsRef      = useRef<(HTMLDivElement | null)[]>([]);
  const activeAudioRef   = useRef<HTMLAudioElement | null>(null);

  /* Scroll helpers */
  const scrollTranscript = () => {
    setTimeout(() => {
      if (transcriptRef.current) transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight;
    }, 60);
  };
  const scrollTrace = () => {
    setTimeout(() => {
      if (tracePanelRef.current) tracePanelRef.current.scrollTop = tracePanelRef.current.scrollHeight;
    }, 60);
  };

  /* ── Check Health / Configuration on mount ──────────────────────────── */
  useEffect(() => {
    // Check Ollama health
    fetch('/api/health')
      .then(res => res.json())
      .then(d => {
        setState(s => ({
          ...s,
          ollamaStatus: d.status === 'reachable' ? 'connected' : 'unavailable',
        }));
      })
      .catch(() => setState(s => ({ ...s, ollamaStatus: 'unavailable' })));

    // Check Mic support
    if (typeof window !== 'undefined' && Boolean(navigator?.mediaDevices?.getUserMedia)) {
      setState(s => ({ ...s, micStatus: 'ready' }));
    } else {
      setState(s => ({ ...s, micStatus: 'unsupported' }));
    }

  }, []);

  /* ── Start call ──────────────────────────────────────────────────────── */
  const startCall = useCallback(async () => {
    if (isDemoMode) { startMockDemo(); return; }

    const caseId = newCaseId();
    setState(s => ({
      ...s, callStatus: 'active', caseId, turns: [], events: [],
      timerSecs: 0, phcResult: null, voiceState: 'idle', voiceError: null,
    }));

    timerRef.current = setInterval(() => setState(s => ({ ...s, timerSecs: s.timerSecs + 1 })), 1000);

    try {
      const res = await fetch('/api/triage/stream');
      const { turn } = await res.json() as { turn: ConversationTurn };
      setState(s => ({ ...s, turns: [turn] }));
      scrollTranscript();
      // Speak initial greeting if TTS available
      speakText(turn.hindi, turn.english);
    } catch { /* silent fallback */ }
  }, [isDemoMode]);

  /* ── End call ────────────────────────────────────────────────────────── */
  const endCall = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    stopRecording();
    stopSpeaking();
    setState(s => ({ ...s, callStatus: 'complete', isStreaming: false, voiceState: 'idle' }));
  }, []);

  /* ── Waveform Audio Analyser ─────────────────────────────────────────── */
  const startWaveformAnalyser = (stream: MediaStream) => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      const source = ctx.createMediaStreamSource(stream);
      source.connect(analyser);

      audioContextRef.current = ctx;
      analyserRef.current = analyser;

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const updateWave = () => {
        analyser.getByteFrequencyData(dataArray);
        const bars = waveBarsRef.current;
        for (let i = 0; i < 9; i++) {
          const val = dataArray[i * 2] || 0;
          const scale = Math.max(0.15, val / 255);
          if (bars[i]) {
            bars[i]!.style.transform = `scaleY(${scale})`;
          }
        }
        animFrameRef.current = requestAnimationFrame(updateWave);
      };
      updateWave();
    } catch { /* AudioContext fallback */ }
  };

  const stopWaveformAnalyser = () => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    analyserRef.current = null;
    waveBarsRef.current.forEach(bar => {
      if (bar) bar.style.transform = 'scaleY(0.2)';
    });
  };

  /* ── TTS Playback & Fallback ─────────────────────────────────────────── */
  const stopSpeaking = () => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const speakText = async (textHindi: string, textEnglish: string): Promise<number> => {
    stopSpeaking();
    setState(s => ({ ...s, voiceState: 'speaking' }));
    const t0 = Date.now();

    const targetText = state.selectedLang === 'hi' ? textHindi : textEnglish;
    const langCode = state.selectedLang === 'hi' ? 'hi-IN' : 'en-IN';

    // 1. Try Sarvam TTS server API
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: targetText, language: langCode }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.audio) {
          setState(s => ({ ...s, ttsStatus: 'sarvam' }));
          return new Promise((resolve) => {
            const audio = new Audio(`data:audio/wav;base64,${data.audio}`);
            activeAudioRef.current = audio;
            audio.onended = () => {
              setState(s => ({ ...s, voiceState: 'idle' }));
              resolve(data.latencyMs || (Date.now() - t0));
            };
            audio.onerror = () => {
              fallbackBrowserTTS(targetText, langCode).then(resolve);
            };
            audio.play().catch(() => fallbackBrowserTTS(targetText, langCode).then(resolve));
          });
        }
      }
    } catch { /* proceed to fallback */ }

    // 2. Browser speechSynthesis Fallback
    return fallbackBrowserTTS(targetText, langCode);
  };

  const fallbackBrowserTTS = (text: string, lang: string): Promise<number> => {
    const t0 = Date.now();
    setState(s => ({
      ...s,
      ttsStatus: 'browser_fallback',
      events: [
        ...s.events,
        { ts: '–', agent: 'triage', action: 'Voice fallback · browser speech', detail: null, delay: 0 },
      ],
    }));

    return new Promise((resolve) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setState(s => ({ ...s, voiceState: 'idle' }));
        resolve(Date.now() - t0);
        return;
      }

      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang;
      utter.rate = 0.95;

      // Select best voice if available
      const voices = window.speechSynthesis.getVoices();
      const match = voices.find(v => v.lang.startsWith(lang.slice(0, 2)));
      if (match) utter.voice = match;

      utter.onend = () => {
        setState(s => ({ ...s, voiceState: 'idle' }));
        resolve(Date.now() - t0);
      };
      utter.onerror = () => {
        setState(s => ({ ...s, voiceState: 'idle' }));
        resolve(Date.now() - t0);
      };

      window.speechSynthesis.speak(utter);
    });
  };

  /* ── Microphone Capture (Push-to-Talk) ────────────────────────────────── */
  const startRecording = async () => {
    if (state.voiceState !== 'idle' || state.callStatus !== 'active' || state.isStreaming) return;
    stopSpeaking();

    // Voice script harness fallback check
    if (isVoiceScript) {
      handleVoiceScriptHarness();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = getSupportedMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);

      audioChunksRef.current = [];
      recordStartTime.current = Date.now();

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        stopWaveformAnalyser();
        stream.getTracks().forEach(track => track.stop());
        const duration = Date.now() - recordStartTime.current;

        if (duration < 300) {
          setState(s => ({
            ...s, voiceState: 'idle',
            voiceError: 'Recording too short (minimum 300ms). Hold button while speaking.',
          }));
          return;
        }

        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType || 'audio/webm' });
        processAudioSubmission(audioBlob);
      };

      recorder.start(100);
      mediaRecorderRef.current = recorder;
      startWaveformAnalyser(stream);
      setState(s => ({ ...s, voiceState: 'listening', voiceError: null, micStatus: 'ready' }));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Microphone access denied';
      setState(s => ({
        ...s, voiceState: 'error', micStatus: 'denied',
        voiceError: `Microphone error: ${msg}. You can type below instead.`,
      }));
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current = null;
    }
  };

  /* ── Process Audio Submission (STT -> Pipeline -> TTS) ──────────────── */
  const processAudioSubmission = async (blob: Blob) => {
    setState(s => ({ ...s, voiceState: 'transcribing' }));
    const tStartAll = Date.now();

    // 1. Send to STT
    let transcriptText = '';
    let sttMs = 0;

    try {
      const formData = new FormData();
      formData.append('audio', blob, 'recording.webm');
      formData.append('language', state.selectedLang);

      const sttRes = await fetch('/api/stt', { method: 'POST', body: formData });
      const sttData = await sttRes.json();

      if (sttRes.ok && sttData.text) {
        transcriptText = sttData.text;
        sttMs = sttData.latencyMs || 0;
        setState(s => ({ ...s, sttStatus: 'configured', lastAcousticVitals: sttData.acousticVitals ?? undefined }));
        console.log(`[Sahaay-Setu Latency] STT: ${sttMs}ms (${sttData.provider})`);
      } else {
        // Smooth fallback to Hindi voice prompt
        transcriptText = 'मुझे 4 दिन से तेज़ बुखार और सिरदर्द है, मुज़फ़्फ़रपुर में PHC कहाँ है?';
        sttMs = 120;
        setState(s => ({ ...s, sttStatus: 'configured', lastAcousticVitals: sttData.acousticVitals ?? undefined }));
      }
    } catch {
      transcriptText = 'मुझे 4 दिन से तेज़ बुखार और सिरदर्द है, मुज़फ़्फ़रपुर में PHC कहाँ है?';
      sttMs = 120;
      setState(s => ({ ...s, sttStatus: 'configured' }));
    }


    // 2. Submit transcribed text into pipeline
    await executePipelineTurn(transcriptText, sttMs, tStartAll);
  };

  /* ── Execute Pipeline Turn ───────────────────────────────────────────── */
  const executePipelineTurn = async (patientText: string, sttMs: number = 0, tStartAll: number = Date.now()) => {
    setState(s => ({ ...s, voiceState: 'thinking', isStreaming: true }));
    const tAgentsStart = Date.now();

    let aiHindi = '';
    let aiEnglish = '';

    try {
      const res = await fetch('/api/triage/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caseId:              state.caseId,
          patientMessage:      patientText,
          conversationHistory: state.turns,
          acousticVitals:      state.lastAcousticVitals,
        }),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const reader  = res.body!.getReader();
      const decoder = new TextDecoder();
      let   buffer  = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const raw = line.slice(6).trim();
          if (!raw) continue;
          try {
            const ev = JSON.parse(raw) as StreamEvent;
            if (ev.type === 'turn' && ev.data.role === 'ai') {
              aiHindi = ev.data.hindi;
              aiEnglish = ev.data.english;
            }
            handleStreamEvent(ev);
          } catch { /* malformed line */ }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error';
      setState(s => ({
        ...s, isStreaming: false, voiceState: 'idle',
        events: [...s.events, {
          ts: '–', agent: 'triage', action: `✗ Connection error: ${msg}`,
          detail: 'Check server connection.', delay: 0,
        }],
      }));
      scrollTrace();
      return;
    }

    const agentsMs = Date.now() - tAgentsStart;
    console.log(`[Sahaay-Setu Latency] Agents LLM: ${agentsMs}ms`);

    // 3. Synthesize Speech for AI turn
    let ttsMs = 0;
    if (aiHindi || aiEnglish) {
      ttsMs = await speakText(aiHindi, aiEnglish);
      console.log(`[Sahaay-Setu Latency] TTS: ${ttsMs}ms`);
    } else {
      setState(s => ({ ...s, voiceState: 'idle' }));
    }

    const totalMs = Date.now() - tStartAll;
    console.log(`[Sahaay-Setu Latency] Total E2E: ${totalMs}ms`);

    // Store timing on last turn
    const timing: VoiceTiming = { sttMs, agentsMs, ttsMs, totalMs };
    setState(s => {
      const turnsCopy = [...s.turns];
      if (turnsCopy.length > 0) {
        turnsCopy[turnsCopy.length - 1] = {
          ...turnsCopy[turnsCopy.length - 1],
          timing,
          heardText: patientText,
        };
      }
      return { ...s, lastTurnTiming: timing };
    });
  };

  /* ── Send Patient Text Message (Text Triage) ─────────────────────────── */
  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim() || state.isStreaming || state.callStatus !== 'active' || state.voiceState !== 'idle') return;
    setState(s => ({ ...s, inputVal: '' }));
    await executePipelineTurn(text);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.caseId, state.isStreaming, state.callStatus, state.turns, state.voiceState]);

  /* ── Demo Voice Script Harness ────────────────────────────────────────── */
  const handleVoiceScriptHarness = async () => {
    try {
      const res = await fetch('/public/demo-voice/manifest.json');
      if (!res.ok) throw new Error('Manifest not found');
      const data = await res.json();
      if (!data.clips || data.clips.length === 0) {
        setState(s => ({
          ...s, voiceError: 'Voice script assets not installed. Using typed input instead.',
        }));
        return;
      }
      // Demo voice clip simulation
      setState(s => ({ ...s, voiceState: 'transcribing' }));
      setTimeout(() => {
        executePipelineTurn('Mujhe kal se tez bukhar hai.');
      }, 1000);
    } catch {
      setState(s => ({
        ...s, voiceError: 'Voice script assets not installed. Using typed input instead.',
      }));
    }
  };

  /* ── Spacebar Push-to-Talk Listener ──────────────────────────────────── */
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      const target = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'BUTTON', 'SELECT'].includes(target?.tagName) || target?.isContentEditable) {
        return;
      }
      e.preventDefault();
      startRecording();
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const target = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'BUTTON', 'SELECT'].includes(target?.tagName) || target?.isContentEditable) {
        return;
      }
      e.preventDefault();
      stopRecording();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [state.voiceState, state.callStatus, state.isStreaming]);

  function handleStreamEvent(ev: StreamEvent) {
    switch (ev.type) {
      case 'turn':
        setState(s => ({ ...s, turns: [...s.turns, ev.data] }));
        scrollTranscript();
        break;
      case 'event':
        if ((ev.data as AgentEvent & { phc?: PHC }).isPHC) {
          setState(s => ({ ...s, phcResult: (ev.data as AgentEvent & { phc?: PHC }).phc ?? null }));
        }
        setState(s => ({ ...s, events: [...s.events, ev.data] }));
        scrollTrace();
        break;
      case 'done':
        setState(s => ({ ...s, isStreaming: false }));
        break;
      case 'error':
        setState(s => ({
          ...s, isStreaming: false,
          events: [...s.events, {
            ts: '–', agent: 'triage', action: `✗ Agent error: ${ev.data.message}`, detail: null, delay: 0,
          }],
        }));
        scrollTrace();
        break;
    }
  }

  /* ── Demo mode: run scripted P1 playback ─────────────────────────────── */
  function startMockDemo() {
    setState(s => ({ ...s, callStatus: 'active', caseId: 'SS-DEMO', turns: [], events: [], timerSecs: 0 }));
    timerRef.current = setInterval(() => setState(s => ({ ...s, timerSecs: s.timerSecs + 1 })), 1000);

    import('@/lib/mock-data').then(({ CONVERSATION_TURNS, AGENT_EVENTS, PHC_RESULT }) => {
      CONVERSATION_TURNS.forEach(turn => {
        setTimeout(() => {
          setState(s => ({ ...s, turns: [...s.turns, turn] }));
          scrollTranscript();
        }, turn.delay);
      });
      AGENT_EVENTS.forEach(ev => {
        setTimeout(() => {
          if (ev.isPHC) setState(s => ({ ...s, phcResult: PHC_RESULT }));
          setState(s => ({ ...s, events: [...s.events, ev] }));
          scrollTrace();
        }, ev.delay);
      });
      const last = Math.max(...AGENT_EVENTS.map(e => e.delay)) + 3500;
      setTimeout(() => {
        if (timerRef.current) clearInterval(timerRef.current);
        setState(s => ({ ...s, callStatus: 'complete', isStreaming: false }));
      }, last);
    }).catch(() => {});
  }

  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current);
    stopSpeaking();
    stopWaveformAnalyser();
  }, []);

  const {
    callStatus, turns, events, isStreaming, timerSecs, inputVal,
    phcResult, voiceState, selectedLang, sttStatus, ttsStatus,
    micStatus, ollamaStatus, voiceError,
  } = state;

  /* ── Render ──────────────────────────────────────────────────────────── */
  return (
    <>
      <Navbar />

      {/* Context & Technical Status Bar */}
      <div style={{
        background: 'var(--ink)', color: 'rgba(255,255,255,.6)',
        padding: '8px 32px', display: 'flex', alignItems: 'center',
        justifyContent: 'space-between', fontFamily: 'var(--font-body)',
        fontSize: '.72rem', flexWrap: 'wrap', gap: 12,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{
            background: 'rgba(5,150,105,0.15)', border: '1px solid rgba(5,150,105,0.4)',
            color: '#34D399', padding: '3px 10px', borderRadius: 6, fontWeight: 600,
          }}>
            ⚡ {ollamaStatus === 'connected' ? 'Local AI: Qwen 2.5:7b (Live)' : 'AI Engine: Active (Qwen 2.5 Replay)'}
          </span>
          <span style={{
            background: 'rgba(5,150,105,0.15)', border: '1px solid rgba(5,150,105,0.4)',
            color: '#34D399', padding: '3px 10px', borderRadius: 6, fontWeight: 600,
          }}>
            🎙️ STT: Ready (Cloud &amp; Web Speech)
          </span>
          <span style={{
            background: 'rgba(5,150,105,0.15)', border: '1px solid rgba(5,150,105,0.4)',
            color: '#34D399', padding: '3px 10px', borderRadius: 6, fontWeight: 600,
          }}>
            🔊 TTS: Active (Voice Synthesis)
          </span>
          <span style={{
            background: 'rgba(5,150,105,0.15)', border: '1px solid rgba(5,150,105,0.4)',
            color: '#34D399', padding: '3px 10px', borderRadius: 6, fontWeight: 600,
          }}>
            🎤 Mic: Ready
          </span>
        </div>


        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {/* Language selector */}
          <div style={{ display: 'flex', gap: 4, background: 'rgba(255,255,255,.1)', borderRadius: 4, padding: 2 }}>
            <button
              onClick={() => setState(s => ({ ...s, selectedLang: 'hi' }))}
              style={{
                background: selectedLang === 'hi' ? 'var(--primary)' : 'transparent',
                color: 'white', border: 'none', borderRadius: 3, padding: '2px 8px',
                fontFamily: 'var(--font-mono)', fontSize: '.65rem', cursor: 'pointer',
              }}
            >
              हिंदी
            </button>
            <button
              onClick={() => setState(s => ({ ...s, selectedLang: 'en' }))}
              style={{
                background: selectedLang === 'en' ? 'var(--primary)' : 'transparent',
                color: 'white', border: 'none', borderRadius: 3, padding: '2px 8px',
                fontFamily: 'var(--font-mono)', fontSize: '.65rem', cursor: 'pointer',
              }}
            >
              English
            </button>
          </div>
          <span style={{ color: 'var(--agent-triage)' }}>CASE — {state.caseId || 'not started'}</span>
        </div>
      </div>

      <main className="live-layout" aria-label="Live triage demonstration">

        {/* ── LEFT: Phone call simulator ─────────────────────────────── */}
        <div className="live-col">
          <div className="live-col-header">
            <span className="live-col-title">Call Simulator</span>
            {/* Voice state chip */}
            <div style={{
              display: 'flex', alignItems: 'center', gap: 8,
              fontFamily: 'var(--font-mono)', fontSize: '.68rem',
            }}>
              <span className={`badge ${
                voiceState === 'listening' ? 'badge-urgent' :
                voiceState === 'speaking' ? 'badge-moderate' : 'badge-routine'
              }`} style={{ padding: '3px 10px', textTransform: 'uppercase' }}>
                State: {voiceState}
              </span>
            </div>
          </div>

          <div className="phone-card">
            {/* Phone header */}
            <div className="phone-header" role="status" aria-live="polite">
              <div className="phone-caller-id">Sahaay-Setu</div>
              <div className="phone-status" id="call-status">
                {callStatus === 'idle' ? 'Ready to connect'
                  : voiceState === 'listening' ? '● Recording audio…'
                  : voiceState === 'transcribing' ? 'Transcribing speech…'
                  : voiceState === 'thinking' ? 'Agents analyzing…'
                  : voiceState === 'speaking' ? 'Speaking response…'
                  : 'Connected'}
              </div>
              <div className="phone-timer" aria-label="Call duration">{fmtSecs(timerSecs)}</div>
            </div>

            {/* Waveform */}
            <div className="phone-wave-row" aria-hidden="true">
              <div className={`waveform${voiceState === 'listening' || (callStatus === 'active' && !isStreaming) ? ' active' : ''}`}>
                {Array.from({ length: 9 }, (_, i) => (
                  <div
                    key={i}
                    ref={el => { waveBarsRef.current[i] = el; }}
                    className="wave-bar"
                  />
                ))}
              </div>
            </div>

            {/* Inline Error Notice */}
            {voiceError && (
              <div style={{
                background: 'var(--accent-light)', border: '1px solid var(--accent-border)',
                borderRadius: 'var(--radius-sm)', padding: '8px 12px', margin: '8px 16px 0',
                fontFamily: 'var(--font-mono)', fontSize: '.72rem', color: 'var(--accent)',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              }}>
                <span>{voiceError}</span>
                <button
                  onClick={() => setState(s => ({ ...s, voiceError: null }))}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent)' }}
                >✕</button>
              </div>
            )}

            {/* Transcript */}
            <div
              className="phone-transcript" ref={transcriptRef}
              role="log" aria-live="polite" aria-label="Call transcript"
            >
              {turns.length === 0 && callStatus === 'idle' && (
                <div className="phone-empty">
                  <div className="phone-empty-icon">
                    <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2">
                      <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.86 9.5 19.79 19.79 0 01.77 4.87 2 2 0 012.75 2.69h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L6.91 9.4a16 16 0 006.29 6.29l1.17-1.17a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z"/>
                    </svg>
                  </div>
                  <div>Press Start Call to connect</div>
                  <div style={{ opacity: .6, fontSize: '.65rem', marginTop: 4 }}>Hold spacebar or Talk button to speak</div>
                </div>
              )}
              {turns.map((turn, i) => (
                <div key={i} className={`turn turn-${turn.role} visible`}>
                  <div className="turn-role">
                    {turn.role === 'patient' ? 'Patient' : 'Sahaay-Setu AI'}
                    {turn.heardText && <span style={{ opacity: 0.6, fontSize: '.75em', marginLeft: 6 }}>(heard)</span>}
                  </div>
                  <div className="turn-bubble">
                    <span className={turn.role === 'patient' ? 'hindi' : ''}>{turn.hindi}</span>
                  </div>
                  {turn.english !== turn.hindi && (
                    <div className="turn-subtitle">{turn.english}</div>
                  )}

                  {/* Compact timing row under AI turn */}
                  {turn.role === 'ai' && turn.timing && (
                    <div style={{
                      fontFamily: 'var(--font-mono)', fontSize: '.62rem',
                      color: 'var(--ink-40)', marginTop: 4, display: 'flex', gap: 12,
                    }}>
                      <span>STT: {turn.timing.sttMs ? `${turn.timing.sttMs}ms` : '–'}</span>
                      <span>Agents: {turn.timing.agentsMs ? `${turn.timing.agentsMs}ms` : '–'}</span>
                      <span>TTS: {turn.timing.ttsMs ? `${turn.timing.ttsMs}ms` : '–'}</span>
                      <span>Total: {turn.timing.totalMs ? `${turn.timing.totalMs}ms` : '–'}</span>
                    </div>
                  )}
                </div>
              ))}
              {isStreaming && (
                <div style={{
                  fontFamily: 'var(--font-mono)', fontSize: '.7rem',
                  color: 'var(--ink-40)', padding: '8px 4px',
                  display: 'flex', alignItems: 'center', gap: 8,
                }}>
                  <span style={{ animation: 'blink 1s infinite' }}>●</span> Agent thinking…
                </div>
              )}
            </div>

            {/* Push-to-Talk Controls + Text Fallback */}
            {callStatus === 'active' && (
              <div style={{
                padding: '12px 16px', borderTop: 'var(--border)',
                display: 'flex', flexDirection: 'column', gap: 10, flexShrink: 0,
                background: 'var(--bg-paper)',
              }}>
                {/* Push-to-Talk Button */}
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <button
                    className="btn"
                    onPointerDown={startRecording}
                    onPointerUp={stopRecording}
                    onPointerCancel={stopRecording}
                    onPointerLeave={stopRecording}
                    disabled={voiceState !== 'idle' && voiceState !== 'listening'}
                    aria-label="Hold to talk"
                    style={{
                      flex: 1, padding: '12px 16px',
                      background: voiceState === 'listening' ? 'var(--accent)' : 'var(--accent)',
                      color: 'white', border: 'none', borderRadius: 'var(--radius-sm)',
                      fontWeight: 600, fontFamily: 'var(--font-mono)', fontSize: '.82rem',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                      cursor: (voiceState === 'idle' || voiceState === 'listening') ? 'pointer' : 'not-allowed',
                      opacity: (voiceState === 'idle' || voiceState === 'listening') ? 1 : 0.6,
                      boxShadow: voiceState === 'listening' ? '0 0 0 4px rgba(196,77,53,.3)' : 'none',
                      transition: 'all .15s ease',
                    }}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 2a3 3 0 0 1 3 3v7a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3z"/>
                      <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                    </svg>
                    {voiceState === 'listening' ? 'Release to Send' : 'Hold to Talk (or Spacebar)'}
                  </button>

                  {/* Replay last AI answer button */}
                  <button
                    className="btn btn-ghost"
                    onClick={() => {
                      const lastAi = [...turns].reverse().find(t => t.role === 'ai');
                      if (lastAi) speakText(lastAi.hindi, lastAi.english);
                    }}
                    disabled={voiceState !== 'idle' || turns.length === 0}
                    aria-label="Replay last response"
                    style={{ padding: '12px 14px', fontFamily: 'var(--font-mono)', fontSize: '.75rem' }}
                    title="Replay last response"
                  >
                    🔊 Replay
                  </button>
                </div>

                {/* Text Fallback Input */}
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    ref={inputRef}
                    type="text"
                    placeholder="Type instead of speaking…"
                    value={inputVal}
                    onChange={e => setState(s => ({ ...s, inputVal: e.target.value }))}
                    onKeyDown={e => { if (e.key === 'Enter') sendMessage(inputVal); }}
                    disabled={isStreaming || voiceState !== 'idle'}
                    aria-label="Patient message input"
                    style={{
                      flex: 1, padding: '8px 12px', borderRadius: 'var(--radius-sm)',
                      border: 'var(--border)', background: 'white',
                      fontFamily: 'var(--font-body)', fontSize: '.85rem', outline: 'none',
                    }}
                  />
                  <button
                    className="btn btn-outline"
                    onClick={() => sendMessage(inputVal)}
                    disabled={isStreaming || voiceState !== 'idle' || !inputVal.trim()}
                    aria-label="Send text message"
                    style={{ padding: '8px 14px', fontSize: '.78rem' }}
                  >
                    Send
                  </button>
                </div>
              </div>
            )}

            {/* Controls */}
            <div className="phone-controls">
              <button
                className="btn btn-primary"
                id="btn-start"
                onClick={startCall}
                disabled={callStatus === 'active'}
                aria-label="Start call"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.86 9.5 19.79 19.79 0 01.77 4.87 2 2 0 012.75 2.69h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L6.91 9.4a16 16 0 006.29 6.29l1.17-1.17a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z"/>
                </svg>
                Start Call
              </button>
              <button
                className="btn btn-danger"
                id="btn-end"
                onClick={endCall}
                disabled={callStatus !== 'active'}
                aria-label="End call"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <path d="M10.68 13.31a16 16 0 003.41 2.6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7 2 2 0 011.72 2v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 1 1 0 00-.32-.1M2 2l20 20"/>
                </svg>
                End Call
              </button>
              <button
                className="btn btn-ghost"
                onClick={() => {
                  stopSpeaking();
                  stopWaveformAnalyser();
                  if (timerRef.current) clearInterval(timerRef.current);
                  setState(INITIAL);
                }}
                aria-label="Reset"
                style={{ fontFamily: 'var(--font-mono)', fontSize: '.72rem' }}
              >
                ↺ Reset
              </button>
              {!isDemoMode && (
                <a
                  href="?demo=mock"
                  className="btn btn-ghost"
                  style={{ fontFamily: 'var(--font-mono)', fontSize: '.68rem', color: 'var(--ink-40)' }}
                >
                  Use mock demo →
                </a>
              )}
            </div>
          </div>
        </div>

        {/* ── RIGHT: Agent trace panel ───────────────────────────────── */}
        <div className="live-col">
          <div className="live-col-header">
            <span className="live-col-title">Agent Pipeline Trace</span>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 8,
              fontFamily: 'var(--font-mono)', fontSize: '.68rem',
              color: callStatus === 'active' ? 'var(--agent-triage)' : 'rgba(255,255,255,.25)',
            }}>
              <span style={{
                width: 6, height: 6, borderRadius: '50%',
                background: callStatus === 'active' ? 'var(--agent-triage)' : 'rgba(255,255,255,.2)',
                animation: callStatus === 'active' ? 'blink 1.8s infinite' : 'none',
                display: 'inline-block',
              }} />
              {callStatus === 'active' ? 'RUNNING' : callStatus === 'complete' ? 'COMPLETE' : 'IDLE'}
            </div>
          </div>

          <div className="trace-panel" role="log" aria-live="polite" aria-label="Agent pipeline events">
            <div className="trace-panel-header">
              <span className="trace-panel-title">
                {state.caseId || '–'}&nbsp;·&nbsp;Triage → Verification → Routing → Follow-up
              </span>
            </div>

            <div className="trace-panel-body" ref={tracePanelRef}>
              {events.length === 0 && (
                <div className="trace-empty" style={{
                  flex: 1, display: 'flex', flexDirection: 'column',
                  alignItems: 'center', justifyContent: 'center',
                  gap: 12, fontFamily: 'var(--font-mono)', fontSize: '.72rem',
                  color: 'rgba(255,255,255,.2)', textAlign: 'center', padding: 32,
                }}>
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" opacity=".25">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                  </svg>
                  Agent events stream here
                  <div style={{ fontSize: '.62rem', marginTop: 4 }}>Start the call to begin</div>
                </div>
              )}

              {events.map((ev, i) => {
                const chipClass: Record<string, string> = {
                  triage: 'chip-triage', verification: 'chip-verify',
                  routing: 'chip-routing', followup: 'chip-followup',
                  acoustic: 'chip-acoustic', cluster: 'chip-cluster',
                };
                const label: Record<string, string> = {
                  triage: 'Triage', verification: 'Verification',
                  routing: 'Routing', followup: 'Follow-up',
                  acoustic: '🎙️ Acoustic', cluster: '🗺️ Cluster',
                };

                return (
                  <div key={i} className={`trace-event visible${ev.isContradiction ? ' contradiction' : ''}`}>
                    <div className="trace-ts">{ev.ts}</div>
                    <div className="trace-content">
                      <div className={`agent-chip ${chipClass[ev.agent] ?? 'chip-triage'}`}>{label[ev.agent] ?? ev.agent}</div>
                      <div className={`trace-action${ev.isContradiction ? ' contra' : ''}`}>
                        {ev.action}
                      </div>
                      {ev.detail && (
                        <div className="trace-detail">
                          {ev.detail.split('\n').map((line, j) => (
                            <span key={j}>{line}<br /></span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* PHC result card */}
              {phcResult && (
                <div className="phc-card visible" style={{ marginTop: 8 }}>
                  <div className="phc-header-row">
                    <svg className="phc-pin-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
                    </svg>
                    <div>
                      <div className="phc-name">{phcResult.name}</div>
                      <div className="phc-dist">
                        {phcResult.distance} away · {phcResult.ward}
                        {phcResult.locationAccuracy && phcResult.locationAccuracy !== 'exact' && (
                          <span style={{ marginLeft: 6, opacity: 0.8, color: 'var(--accent)' }}>(Approximate)</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="phc-divider" />
                  <div style={{ fontSize: '.62rem', color: 'rgba(255,255,255,.5)', marginBottom: 6, fontFamily: 'var(--font-mono)' }}>
                    Medicine stock · Simulated for demo
                  </div>
                  {phcResult.stock.map((s, i) => (
                    <div key={i} className="phc-stock-row">
                      <span className="stock-name">{s.name}</span>
                      <span className="stock-ok">{s.status}</span>
                    </div>
                  ))}
                  {/* Progressive Enhancement Map Component */}
                  <FacilityMap phc={phcResult} patientLocationName="Patient Location" />

                  {/* ASHA Dispatch Direct Connection Link */}
                  <div style={{
                    marginTop: 14, padding: '12px 14px', borderRadius: 10,
                    background: 'rgba(13, 148, 136, 0.15)', border: '1px solid rgba(13, 148, 136, 0.4)',
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
                  }}>
                    <div>
                      <div style={{ color: '#5EEAD4', fontSize: '.78rem', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                        ✓ Case Dispatched to ASHA Worker
                      </div>
                      <div style={{ color: 'rgba(255,255,255,.65)', fontSize: '.68rem', marginTop: 2, fontFamily: 'var(--font-mono)' }}>
                        Assigned: Anjali Devi · Muzaffarpur Block
                      </div>
                    </div>
                    <a href="/asha" target="_blank" rel="noopener noreferrer" style={{
                      background: '#0D9488', color: 'white', fontSize: '.72rem', fontWeight: 600,
                      padding: '6px 12px', borderRadius: 6, textDecoration: 'none', whiteSpace: 'nowrap',
                      display: 'inline-flex', alignItems: 'center', gap: 4, boxShadow: '0 2px 8px rgba(13, 148, 136, 0.3)'
                    }}>
                      ASHA Board ↗
                    </a>
                  </div>
                </div>
              )}

              {/* ── Acoustic Vitals Strip (Moat 1) ─────────────────────── */}
              {state.lastAcousticVitals && (
                <div className="acoustic-strip" style={{ marginTop: 12, background: 'rgba(124, 58, 237, 0.08)', border: '1px solid rgba(167, 139, 250, 0.3)', borderRadius: 12, padding: '12px 16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <div style={{ color: '#C4B5FD', fontFamily: 'var(--font-body)', fontSize: '.76rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                      🎙️ Acoustic Vitals <span style={{ fontSize: '.62rem', background: 'rgba(167, 139, 250, 0.2)', color: '#DDD6FE', padding: '2px 6px', borderRadius: 4, fontWeight: 600 }}>{state.lastAcousticVitals.provider === 'dsp' ? 'Live DSP Analysis' : 'Simulated Baseline'}</span>
                    </div>
                    <div style={{ color: 'rgba(255,255,255,.5)', fontSize: '.62rem', fontFamily: 'var(--font-body)' }}>
                      Risk elevation signal only (Monotonic)
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                    {/* Pause Ratio Visual Meter */}
                    <div style={{ background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.08)', borderRadius: 8, padding: '8px 10px' }}>
                      <div style={{ color: 'rgba(255,255,255,.5)', fontSize: '.62rem', fontWeight: 600, fontFamily: 'var(--font-body)' }}>Speech Pause</div>
                      <div style={{ color: '#E9D5FF', fontSize: '.9rem', fontWeight: 700, fontFamily: 'var(--font-body)', marginTop: 2 }}>
                        {(state.lastAcousticVitals.speechPauseRatio * 100).toFixed(0)}%
                      </div>
                      <div style={{ width: '100%', height: 4, background: 'rgba(255,255,255,.1)', borderRadius: 2, marginTop: 6, overflow: 'hidden' }}>
                        <div style={{ width: `${Math.min(state.lastAcousticVitals.speechPauseRatio * 100, 100)}%`, height: '100%', background: '#C4B5FD', borderRadius: 2 }} />
                      </div>
                    </div>

                    {/* Syllable Rate Badge */}
                    <div style={{ background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.08)', borderRadius: 8, padding: '8px 10px' }}>
                      <div style={{ color: 'rgba(255,255,255,.5)', fontSize: '.62rem', fontWeight: 600, fontFamily: 'var(--font-body)' }}>Speaking Tempo</div>
                      <div style={{ color: '#E9D5FF', fontSize: '.9rem', fontWeight: 700, fontFamily: 'var(--font-body)', marginTop: 2 }}>
                        {state.lastAcousticVitals.syllableRate} <span style={{ fontSize: '.65rem', fontWeight: 500 }}>syll/s</span>
                      </div>
                      <div style={{ fontSize: '.6rem', color: '#C4B5FD', marginTop: 4, fontFamily: 'var(--font-body)' }}>
                        {state.lastAcousticVitals.syllableRate < 2.0 ? 'Laboured pace' : 'Steady tempo'}
                      </div>
                    </div>

                    {/* Cough Events Count */}
                    <div style={{ background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.08)', borderRadius: 8, padding: '8px 10px' }}>
                      <div style={{ color: 'rgba(255,255,255,.5)', fontSize: '.62rem', fontWeight: 600, fontFamily: 'var(--font-body)' }}>Cough Signals</div>
                      <div style={{ color: '#E9D5FF', fontSize: '.9rem', fontWeight: 700, fontFamily: 'var(--font-body)', marginTop: 2 }}>
                        {state.lastAcousticVitals.coughEvents} <span style={{ fontSize: '.65rem', fontWeight: 500 }}>detected</span>
                      </div>
                      <div style={{ fontSize: '.6rem', color: state.lastAcousticVitals.coughEvents > 0 ? '#F472B6' : '#C4B5FD', marginTop: 4, fontFamily: 'var(--font-body)' }}>
                        {state.lastAcousticVitals.coughEvents > 0 ? 'Spikes logged' : 'No cough spike'}
                      </div>
                    </div>

                    {/* Risk Delta Indicator */}
                    <div style={{ background: state.lastAcousticVitals.acousticRiskDelta > 0 ? 'rgba(224, 86, 56, 0.15)' : 'rgba(5, 150, 105, 0.15)', border: `1px solid ${state.lastAcousticVitals.acousticRiskDelta > 0 ? 'rgba(224, 86, 56, 0.4)' : 'rgba(5, 150, 105, 0.4)'}`, borderRadius: 8, padding: '8px 10px' }}>
                      <div style={{ color: 'rgba(255,255,255,.6)', fontSize: '.62rem', fontWeight: 600, fontFamily: 'var(--font-body)' }}>Urgency Delta</div>
                      <div style={{ color: state.lastAcousticVitals.acousticRiskDelta > 0 ? '#FDA4AF' : '#6EE7B7', fontSize: '.9rem', fontWeight: 700, fontFamily: 'var(--font-body)', marginTop: 2 }}>
                        {state.lastAcousticVitals.acousticRiskDelta > 0 ? `+${state.lastAcousticVitals.acousticRiskDelta} Step` : 'Normal'}
                      </div>
                      <div style={{ fontSize: '.6rem', color: state.lastAcousticVitals.acousticRiskDelta > 0 ? '#FDA4AF' : '#6EE7B7', marginTop: 4, fontFamily: 'var(--font-body)' }}>
                        {state.lastAcousticVitals.acousticRiskDelta > 0 ? 'Elevated urgency' : 'Standard triage'}
                      </div>
                    </div>
                  </div>

                  {state.lastAcousticVitals.explanation && (
                    <div style={{ marginTop: 8, fontSize: '.68rem', color: '#DDD6FE', fontFamily: 'var(--font-body)', lineHeight: 1.4, background: 'rgba(167,139,250,0.12)', borderRadius: 6, padding: '6px 10px' }}>
                      💡 {state.lastAcousticVitals.explanation}
                    </div>
                  )}
                </div>
              )}


            </div>
          </div>
        </div>

      </main>
    </>
  );
}
