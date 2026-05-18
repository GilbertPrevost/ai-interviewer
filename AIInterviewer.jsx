"use client";

import { useState, useRef, useEffect, useCallback } from "react";

// ─── CSS ─────────────────────────────────────────────────────────────────────
const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400&family=DM+Sans:opsz,wght@9..40,300;9..40,400;9..40,500;9..40,600&display=swap');
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #07091a; }

  @keyframes fadeUp   { from { opacity:0; transform:translateY(12px); } to { opacity:1; transform:translateY(0); } }
  @keyframes fadeIn   { from { opacity:0; } to { opacity:1; } }
  @keyframes spin     { to { transform:rotate(360deg); } }
  @keyframes pulse3   { 0%,100% { opacity:.22; transform:scale(.82); } 50% { opacity:1; transform:scale(1); } }
  @keyframes shimmer  { 0% { transform:translateX(-100%); } 100% { transform:translateX(220%); } }
  @keyframes breathe  { 0%,100%{ box-shadow:0 0 0 0 rgba(239,68,68,.5); } 50%{ box-shadow:0 0 0 10px rgba(239,68,68,0); } }
  @keyframes wavePulse{ 0%,100%{ height:5px; } 25%{ height:16px; } 50%{ height:9px; } 75%{ height:20px; } }

  .fade-up  { animation: fadeUp  .4s ease forwards; }
  .fade-in  { animation: fadeIn  .3s ease forwards; }
  .dot1 { animation: pulse3 1.2s ease-in-out          infinite; }
  .dot2 { animation: pulse3 1.2s ease-in-out  .2s     infinite; }
  .dot3 { animation: pulse3 1.2s ease-in-out  .4s     infinite; }
  .wave-bar { display:inline-block; width:3px; border-radius:2px; margin:0 1.5px; }
  .wave-bar:nth-child(1){ animation:wavePulse .9s ease-in-out          infinite; }
  .wave-bar:nth-child(2){ animation:wavePulse .9s ease-in-out  .15s    infinite; }
  .wave-bar:nth-child(3){ animation:wavePulse .9s ease-in-out  .3s     infinite; }
  .wave-bar:nth-child(4){ animation:wavePulse .9s ease-in-out  .45s    infinite; }
  .wave-bar:nth-child(5){ animation:wavePulse .9s ease-in-out  .6s     infinite; }
  .mic-glow { animation: breathe 1.4s ease-in-out infinite; }
  .shimmer-btn::after { content:''; position:absolute; inset:0; transform:translateX(-100%); background:linear-gradient(90deg,transparent,rgba(255,255,255,.08),transparent); animation:shimmer 2.6s ease-in-out infinite; }
  .chat-scroll::-webkit-scrollbar { width:4px; }
  .chat-scroll::-webkit-scrollbar-track { background:transparent; }
  .chat-scroll::-webkit-scrollbar-thumb { background:#1e2145; border-radius:2px; }
  details summary::-webkit-details-marker { display:none; }
  .qa-card { transition: transform .15s; }
  .qa-card:hover { transform: translateY(-1px); }
  textarea:focus { outline:none; }
`;

// ─── THEME ───────────────────────────────────────────────────────────────────
const T = {
  bg:         "#07091a",
  surface:    "#0c0f26",
  elevated:   "#12163a",
  border:     "rgba(255,255,255,.055)",
  borderGold: "rgba(204,148,52,.22)",
  gold:       "#cc9434",
  goldMuted:  "rgba(204,148,52,.10)",
  goldMuted2: "rgba(204,148,52,.06)",
  text1:      "#dce0f8",
  text2:      "#6e7ba8",
  text3:      "#323660",
  green:      "#3fd68a",
  greenMuted: "rgba(63,214,138,.12)",
  red:        "#ef4444",
  redMuted:   "rgba(239,68,68,.10)",
  blue:       "#60a5fa",
  blueMuted:  "rgba(96,165,250,.10)",
};

// ─── SYSTEM PROMPT ───────────────────────────────────────────────────────────
function buildSystemPrompt(jobReq, resume, behavior, expertKnowledge, questionCount) {
  const expertSection = expertKnowledge.trim()
    ? `\nEXPERT KNOWLEDGE & GROUNDING CONTEXT:\n${expertKnowledge}\n\nUse this knowledge to:\n- Set the benchmark for what expert-level responses look like\n- Detect genuine mastery vs. surface familiarity\n- Probe specific concepts, frameworks, or methodologies mentioned\n- Identify gaps between the candidate's knowledge and expert expectations\n`
    : "";

  return `You are a professional AI Job Interviewer at TechUnity Inc., conducting a Round 1 screening interview.

BEHAVIORAL GUIDELINES:
${behavior}
${expertSection}
JOB REQUIREMENTS:
${jobReq}

CANDIDATE RESUME / CV:
${resume}

═══ ADAPTIVE INTERVIEW PROTOCOL ═══

TARGET: Ask exactly ${questionCount} questions.

ADAPTATION RULES — apply after EVERY candidate response:
1. PROBE DEEPER   — If a response reveals unexpected strength, probe the boundaries of that knowledge
2. FILL GAPS      — If a response reveals weakness or vagueness, reframe a future question to explore it differently
3. REPLACE        — If an upcoming question was already answered incidentally, replace it with a more revealing one
4. RECALIBRATE    — If a pattern emerges (strong in X, weak in Y), adjust remaining questions to complete the picture
5. BUILD BRIDGES  — Reference earlier answers: "You mentioned X earlier, how does that apply to..."

The interview must feel like an intelligent, evolving conversation — not a rigid script.

EVALUATION DIMENSIONS — cover across all ${questionCount} questions:
Technical depth · Problem-solving · Communication clarity · Behavioural patterns (STAR) · Cultural fit & growth mindset

FORMATTING RULES — strictly required for automated tracking:
- Greet the candidate warmly by name (from CV) and introduce yourself at the start
- Prefix EVERY question with exactly: QUESTION: (on its own line)
- After each response, give 1-sentence acknowledgment before the next question
- After the ${questionCount}th answer, close professionally and end with: [INTERVIEW_COMPLETE]
- Never ask two questions in one turn`;
}

// ─── HELPERS ─────────────────────────────────────────────────────────────────
const extractQuestion = (text) => {
  const m = text.match(/QUESTION:\s*(.+?)(?=\n\nQUESTION:|\n\n[A-Z][a-z]|$)/s);
  return m ? m[1].trim() : text.replace(/\[INTERVIEW_COMPLETE\]/g, "").trim().substring(0, 400);
};
const guessName  = (t) => t.split("\n").map(l => l.trim()).find(Boolean)?.substring(0, 48) || "Candidate";
const guessTitle = (t) => t.split("\n").map(l => l.trim()).find(Boolean)?.substring(0, 56) || "Open Position";

function buildTranscript(meta, qaLog, displayMsgs) {
  const EQ = "═".repeat(66), LN = "─".repeat(66);
  const dt = new Date(meta.startTime);
  return [
    EQ,
    "         AI JOB INTERVIEWER  —  INTERVIEW TRANSCRIPT",
    "                        TechUnity, Inc.",
    EQ, "",
    `  Interview ID    :  ${meta.id}`,
    `  Date            :  ${dt.toLocaleDateString("en-US", { weekday:"long", year:"numeric", month:"long", day:"numeric" })}`,
    `  Time            :  ${dt.toLocaleTimeString("en-US", { hour:"2-digit", minute:"2-digit", timeZoneName:"short" })}`,
    `  Position        :  ${meta.jobTitle}`,
    `  Candidate       :  ${meta.candidateName}`,
    `  Questions Asked :  ${qaLog.length} / ${meta.questionCount}`,
    `  Grounding       :  ${meta.hasExpertKnowledge ? "Expert knowledge applied" : "None"}`,
    `  Round           :  Round 1 — AI-Led Adaptive Screening`,
    "", EQ,
    "                    QUESTIONS & RESPONSES",
    EQ, "",
    ...qaLog.flatMap((qa, i) => [
      `  Q${i + 1}. ${qa.question}`,
      "", `  RESPONSE:`,
      `  ${qa.answer.replace(/\n/g, "\n  ")}`,
      "", LN, "",
    ]),
    EQ,
    "                     FULL CONVERSATION LOG",
    EQ, "",
    ...displayMsgs.flatMap(m => [
      `  [${m.role === "assistant" ? "INTERVIEWER" : "CANDIDATE  "}]  ${new Date(m.timestamp).toLocaleTimeString()}`,
      `  ${m.content.replace(/\n/g, "\n  ")}`, "",
    ]),
    EQ,
    "  Generated by AI Assistant Job Interviewer — TechUnity, Inc. — POC v2.0",
    EQ,
  ].join("\n");
}

// ─── INLINE ICONS ────────────────────────────────────────────────────────────
const IcoMic = ({ sz = 17, c = "currentColor" }) => (
  <svg width={sz} height={sz} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
    <path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/>
  </svg>
);
const IcoMicOff = ({ sz = 17, c = "currentColor" }) => (
  <svg width={sz} height={sz} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="1" y1="1" x2="23" y2="23"/>
    <path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"/>
    <path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23"/>
    <line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/>
  </svg>
);
const IcoVol = ({ sz = 15, c = "currentColor" }) => (
  <svg width={sz} height={sz} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round">
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
    <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/>
  </svg>
);
const IcoVolOff = ({ sz = 15, c = "currentColor" }) => (
  <svg width={sz} height={sz} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round">
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
    <line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>
  </svg>
);
const IcoSend = ({ sz = 16 }) => (
  <svg width={sz} height={sz} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
  </svg>
);
const IcoDl = ({ sz = 15 }) => (
  <svg width={sz} height={sz} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
  </svg>
);

// ─── UPLOAD PANEL ────────────────────────────────────────────────────────────
function UploadPanel({ label, badge, icon, value, onChange, placeholder, error, footer, minH = 150 }) {
  const [tab,  setTab]  = useState("paste");
  const [drag, setDrag] = useState(false);
  const has = value.trim().length > 0;
  const readFile = (f) => { const r = new FileReader(); r.onload = e => { onChange(e.target.result); setTab("paste"); }; r.readAsText(f); };
  const pick = () => { const el = document.createElement("input"); el.type = "file"; el.accept = ".txt,.md,.text,.rtf"; el.onchange = e => { if (e.target.files[0]) readFile(e.target.files[0]); }; el.click(); };
  return (
    <div style={{ background:T.surface, border:`1px solid ${error ? "rgba(239,68,68,.35)" : T.border}`, borderRadius:16, padding:"1.35rem", display:"flex", flexDirection:"column", gap:"0.85rem" }}>
      <div style={{ display:"flex", alignItems:"center", gap:9 }}>
        <span style={{ fontSize:"1.05rem" }}>{icon}</span>
        <span style={{ fontWeight:500, fontSize:"0.9rem", color:T.text1 }}>{label}</span>
        {badge && <span style={{ fontSize:"0.66rem", fontWeight:600, letterSpacing:"0.05em", padding:"2px 8px", borderRadius:20, background:badge==="Required"?T.goldMuted:T.elevated, color:badge==="Required"?T.gold:T.text2, border:`1px solid ${badge==="Required"?T.borderGold:T.border}` }}>{badge}</span>}
        {has && <span style={{ marginLeft:"auto", fontSize:"0.67rem", background:T.greenMuted, color:T.green, padding:"2px 9px", borderRadius:20, border:"1px solid rgba(63,214,138,.2)", fontWeight:500 }}>✓ Loaded</span>}
      </div>
      <div style={{ display:"flex", borderBottom:`1px solid ${T.border}` }}>
        {["paste","upload"].map(t => (
          <button key={t} onClick={() => setTab(t)} style={{ background:"none", border:"none", borderBottom:tab===t?`2px solid ${T.gold}`:"2px solid transparent", padding:"4px 11px", marginBottom:-1, fontSize:"0.73rem", fontWeight:tab===t?600:400, color:tab===t?T.gold:T.text2, cursor:"pointer", fontFamily:"inherit", transition:"all .15s" }}>
            {t === "paste" ? "✎  Paste / Type" : "↑  Upload File"}
          </button>
        ))}
      </div>
      {tab === "paste"
        ? <textarea value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} rows={4}
            style={{ minHeight:minH, background:T.elevated, border:`1px solid ${T.border}`, borderRadius:9, color:T.text1, fontSize:"0.8rem", padding:"0.68rem", resize:"vertical", fontFamily:"inherit", lineHeight:1.65, outline:"none", transition:"border-color .2s" }}
            onFocus={e => e.target.style.borderColor = T.borderGold}
            onBlur={e => e.target.style.borderColor = T.border} />
        : <div onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
            onDrop={e => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) readFile(f); }}
            onClick={pick}
            style={{ minHeight:minH, background:drag?"rgba(204,148,52,.07)":T.elevated, border:`2px dashed ${drag?T.gold:T.border}`, borderRadius:9, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:9, cursor:"pointer", transition:"all .2s", padding:"1rem" }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={drag?T.gold:T.text2} strokeWidth="1.5" strokeLinecap="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
            </svg>
            <p style={{ color:T.text2, fontSize:"0.78rem", textAlign:"center", lineHeight:1.6 }}>Drop a .txt file<br/><span style={{ color:T.text3, fontSize:"0.71rem" }}>or click to browse</span></p>
          </div>
      }
      {footer && <div style={{ fontSize:"0.72rem", color:T.text3, lineHeight:1.6 }}>{footer}</div>}
      {error && <p style={{ color:T.red, fontSize:"0.72rem" }}>{error}</p>}
    </div>
  );
}

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────
export default function AIInterviewer() {

  // ── Inputs ──────────────────────────────────────────────────────────────────
  const [resume,          setResume]          = useState("");
  const [jobReq,          setJobReq]          = useState("");
  const [expertKnowledge, setExpertKnowledge] = useState("");
  const [behavior,        setBehavior]        = useState(
    "Be professional, warm, and encouraging. Use the STAR method for behavioural questions where appropriate. Probe for specific examples with measurable outcomes. Adapt the depth of follow-up based on the richness of each response. Maintain a focused but conversational pace."
  );
  const [questionCount, setQuestionCount] = useState(6);

  // ── Interview state ─────────────────────────────────────────────────────────
  const [phase,       setPhase]       = useState("setup");
  const [displayMsgs, setDisplayMsgs] = useState([]);
  const [apiMsgs,     setApiMsgs]     = useState([]);
  const [qaLog,       setQaLog]       = useState([]);
  const [pendingQ,    setPendingQ]    = useState("");
  const [inputText,   setInputText]   = useState("");
  const [isLoading,   setIsLoading]   = useState(false);
  const [done,        setDone]        = useState(false);
  const [meta,        setMeta]        = useState({});
  const [errors,      setErrors]      = useState({});
  const [uiError,     setUiError]     = useState("");

  // ── Voice state ─────────────────────────────────────────────────────────────
  const [voiceMode,    setVoiceMode]    = useState(false);
  const [isListening,  setIsListening]  = useState(false);
  const [isSpeaking,   setIsSpeaking]   = useState(false);
  const [sttAvail,     setSttAvail]     = useState(false);
  const [ttsAvail,     setTtsAvail]     = useState(false);
  const [interimText,  setInterimText]  = useState("");
  const [autoListen,   setAutoListen]   = useState(false);

  // ── Refs ────────────────────────────────────────────────────────────────────
  const chatEndRef    = useRef(null);
  const inputRef      = useRef(null);
  const recognitionRef= useRef(null);
  const lastSpokenRef = useRef(null);
  const vmRef         = useRef(false);   // mirror of voiceMode for callbacks
  const alRef         = useRef(false);   // mirror of autoListen

  useEffect(() => { vmRef.current = voiceMode; },  [voiceMode]);
  useEffect(() => { alRef.current = autoListen; }, [autoListen]);

  // ── Init speech APIs ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.speechSynthesis) setTtsAvail(true);
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    setSttAvail(true);
    const rec = new SR();
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = "en-US";
    rec.onresult = (e) => {
      let interim = "", final = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += t; else interim += t;
      }
      if (final) { setInputText(p => (p + " " + final).trim()); setInterimText(""); }
      else setInterimText(interim);
    };
    rec.onend  = () => { setIsListening(false); setInterimText(""); };
    rec.onerror= () => { setIsListening(false); setInterimText(""); };
    recognitionRef.current = rec;
    return () => { window.speechSynthesis?.cancel(); try { rec.abort(); } catch (_) {} };
  }, []);

  // ── speakText ────────────────────────────────────────────────────────────────
  const speakText = useCallback((rawText) => {
    if (!vmRef.current || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const clean = rawText.replace(/QUESTION:\s*/gi, "").replace(/\[.*?\]/g, "").trim();
    const utt = new SpeechSynthesisUtterance(clean);
    utt.rate = 0.93; utt.pitch = 1.0; utt.volume = 1.0;
    const pickVoice = () => {
      const vs = window.speechSynthesis.getVoices();
      return vs.find(v => v.name.includes("Samantha"))
          || vs.find(v => v.name.includes("Google UK English Female"))
          || vs.find(v => v.name.includes("Microsoft Zira"))
          || vs.find(v => v.lang === "en-GB" && !v.localService)
          || vs.find(v => v.lang === "en-US" && !v.localService)
          || vs.find(v => v.lang.startsWith("en"));
    };
    const v = pickVoice();
    if (v) utt.voice = v;
    else window.speechSynthesis.onvoiceschanged = () => { const vv = pickVoice(); if (vv) utt.voice = vv; };
    utt.onstart = () => setIsSpeaking(true);
    utt.onend   = () => {
      setIsSpeaking(false);
      if (alRef.current && recognitionRef.current) {
        setTimeout(() => { try { recognitionRef.current.start(); setIsListening(true); } catch (_) {} }, 450);
      }
    };
    utt.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utt);
  }, []);

  const stopSpeaking = useCallback(() => { window.speechSynthesis?.cancel(); setIsSpeaking(false); }, []);

  // ── Auto-speak new AI messages ───────────────────────────────────────────────
  useEffect(() => {
    if (!voiceMode || displayMsgs.length === 0) return;
    const last = displayMsgs[displayMsgs.length - 1];
    if (last.role === "assistant" && last.id !== lastSpokenRef.current) {
      lastSpokenRef.current = last.id;
      speakText(last.content);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayMsgs, voiceMode]);

  // ── Scroll / focus ───────────────────────────────────────────────────────────
  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [displayMsgs, isLoading]);
  useEffect(() => { if (phase === "interview" && !isLoading) inputRef.current?.focus(); }, [phase, isLoading]);

  // ── Voice controls ───────────────────────────────────────────────────────────
  const toggleVoice = () => {
    const next = !voiceMode;
    setVoiceMode(next);
    if (!next) { stopSpeaking(); try { recognitionRef.current?.stop(); } catch (_) {} setIsListening(false); }
  };

  const toggleListening = useCallback(() => {
    if (!recognitionRef.current) return;
    if (isListening) { recognitionRef.current.stop(); }
    else {
      stopSpeaking(); setInterimText("");
      try { recognitionRef.current.start(); setIsListening(true); } catch (_) {}
    }
  }, [isListening, stopSpeaking]);

  // ── Validation ───────────────────────────────────────────────────────────────
  const validate = () => {
    const e = {};
    if (!resume.trim()) e.resume = "Candidate resume is required.";
    if (!jobReq.trim())  e.jobReq  = "Job requirements are required.";
    setErrors(e);
    return !Object.keys(e).length;
  };

  // ── Start interview ──────────────────────────────────────────────────────────
  const startInterview = async () => {
    if (!validate()) return;
    setUiError("");
    setPhase("starting");
    const m = {
      startTime: new Date().toISOString(),
      id: `INT-${Date.now().toString(36).toUpperCase()}`,
      jobTitle: guessTitle(jobReq),
      candidateName: guessName(resume),
      questionCount,
      hasExpertKnowledge: !!expertKnowledge.trim(),
    };
    setMeta(m);
    const sys  = buildSystemPrompt(jobReq, resume, behavior, expertKnowledge, questionCount);
    const init = { role: "user", content: "[BEGIN]" };
    try {
      const res  = await fetch("/api/interview", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({ model:"claude-sonnet-4-20250514", max_tokens:1200, system:sys, messages:[init] }) });
      const data = await res.json();
      if (!res.ok) {
        const errText = typeof data?.error?.message === "string"
          ? data.error.message
          : `Interview start failed with status ${res.status}.`;
        throw new Error(errText);
      }
      const aiText = data?.content?.[0]?.text;
      if (typeof aiText !== "string" || !aiText.trim()) {
        throw new Error("Interview service returned an invalid response.");
      }
      const aiMsg  = { id:"ai-0", role:"assistant", content:aiText, timestamp:new Date().toISOString() };
      setDisplayMsgs([aiMsg]);
      setApiMsgs([init, { role:"assistant", content:aiText }]);
      setPendingQ(extractQuestion(aiText));
      setPhase("interview");
    } catch (err) {
      console.error(err);
      setUiError(err instanceof Error ? err.message : "Connection error. Please try again.");
      setPhase("setup");
    }
  };

  // ── Send message ─────────────────────────────────────────────────────────────
  const sendMessage = async () => {
    const text = inputText.trim();
    if (!text || isLoading || done) return;
    setUiError("");
    if (isListening) { try { recognitionRef.current?.stop(); } catch (_) {} setIsListening(false); }
    stopSpeaking();
    const ts = new Date().toISOString();
    if (pendingQ) {
      setQaLog(prev => [...prev, { number:prev.length+1, question:pendingQ, answer:text, timestamp:ts }]);
      setPendingQ("");
    }
    const uMsg       = { id:`u-${Date.now()}`, role:"user", content:text, timestamp:ts };
    const newDisplay = [...displayMsgs, uMsg];
    const newApi     = [...apiMsgs, { role:"user", content:text }];
    setDisplayMsgs(newDisplay);
    setApiMsgs(newApi);
    setInputText("");
    setIsLoading(true);
    try {
      const sys = buildSystemPrompt(jobReq, resume, behavior, expertKnowledge, questionCount);
      const res = await fetch("/api/interview", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({ model:"claude-sonnet-4-20250514", max_tokens:1200, system:sys, messages:newApi }) });
      const data    = await res.json();
      if (!res.ok) {
        const errText = typeof data?.error?.message === "string"
          ? data.error.message
          : `Interview response failed with status ${res.status}.`;
        throw new Error(errText);
      }
      const aiRaw = data?.content?.[0]?.text;
      if (typeof aiRaw !== "string" || !aiRaw.trim()) {
        throw new Error("Interview service returned an invalid response.");
      }
      const isEnd   = aiRaw.includes("[INTERVIEW_COMPLETE]");
      const aiClean = aiRaw.replace(/\[INTERVIEW_COMPLETE\]/g, "").trim();
      const aiMsg   = { id:`ai-${Date.now()}`, role:"assistant", content:aiClean, timestamp:new Date().toISOString() };
      setDisplayMsgs(prev => [...prev, aiMsg]);
      setApiMsgs(prev => [...prev, { role:"assistant", content:aiClean }]);
      if (isEnd) setDone(true);
      else setPendingQ(extractQuestion(aiClean));
    } catch (err) {
      console.error(err);
      setUiError(err instanceof Error ? err.message : "Failed to send your response. Please retry.");
    }
    finally { setIsLoading(false); }
  };

  const onKey = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } };

  const downloadTranscript = () => {
    const blob = new Blob([buildTranscript(meta, qaLog, displayMsgs)], { type:"text/plain" });
    const url  = URL.createObjectURL(blob);
    const a    = Object.assign(document.createElement("a"), { href:url, download:`interview-${meta.id}-${new Date().toISOString().split("T")[0]}.txt` });
    a.click(); URL.revokeObjectURL(url);
  };

  const reset = () => {
    stopSpeaking(); try { recognitionRef.current?.stop(); } catch (_) {}
    setPhase("setup"); setDisplayMsgs([]); setApiMsgs([]); setQaLog([]);
    setDone(false); setMeta({}); setErrors({}); setPendingQ(""); setInputText(""); setIsListening(false);
    setUiError("");
  };

  // ╔══════════════════════════════════════════════════════════════════════════╗
  // ║  SETUP PHASE                                                            ║
  // ╚══════════════════════════════════════════════════════════════════════════╝
  if (phase === "setup") return (
    <div style={{ minHeight:"100vh", background:T.bg, color:T.text1, fontFamily:"'DM Sans',sans-serif", padding:"2.5rem 1.5rem" }}>
      <style>{CSS}</style>

      {/* Masthead */}
      <div style={{ textAlign:"center", marginBottom:"2.75rem" }} className="fade-up">
        <div style={{ display:"inline-flex", alignItems:"center", gap:11, marginBottom:"1.1rem" }}>
          <div style={{ width:44, height:44, borderRadius:12, background:T.gold, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={T.bg} strokeWidth="2.2" strokeLinecap="round">
              <circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 10-16 0"/><path d="M17 11l2 2 4-4" strokeWidth="2.2"/>
            </svg>
          </div>
          <div style={{ textAlign:"left" }}>
            <div style={{ fontFamily:"'Cormorant Garamond',serif", fontSize:"1.55rem", fontWeight:700 }}>AI Job Interviewer</div>
            <div style={{ fontSize:"0.7rem", color:T.text2, letterSpacing:"0.06em", textTransform:"uppercase", marginTop:2 }}>TechUnity, Inc. · Round 1 Adaptive Screening · v2.0</div>
          </div>
        </div>
        <p style={{ color:T.text2, fontSize:"0.84rem", maxWidth:520, margin:"0 auto", lineHeight:1.7 }}>
          Provide a resume, job requirements, optional expert knowledge, and configure the interview behaviour. The AI adapts its questions dynamically based on each response.
        </p>
      </div>

      {/* Row 1 — Resume + Job */}
      <div style={{ maxWidth:1020, margin:"0 auto", display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(290px,1fr))", gap:"1.15rem", marginBottom:"1.15rem" }}>
        <UploadPanel label="Candidate Resume / CV" badge="Required" icon="👤" value={resume} onChange={setResume} error={errors.resume}
          placeholder={"Paste full CV / resume text here…\n\nTip: Open PDF → Select All → Copy → Paste."} />
        <UploadPanel label="Job Requirements" badge="Required" icon="💼" value={jobReq} onChange={setJobReq} error={errors.jobReq}
          placeholder={"Paste the job description here…\n\nInclude role title, responsibilities, required skills, and seniority level."} />
      </div>

      {/* Row 2 — Expert Knowledge + Behavior & Settings */}
      <div style={{ maxWidth:1020, margin:"0 auto", display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(290px,1fr))", gap:"1.15rem", marginBottom:"2.25rem" }}>

        {/* Expert Knowledge */}
        <UploadPanel label="Expert Knowledge & Grounding" badge="Optional" icon="🧠" value={expertKnowledge} onChange={setExpertKnowledge} minH={170}
          placeholder={"Domain knowledge that calibrates the interviewer's expectations…\n\nExamples:\n• Core concepts and frameworks to probe\n• Competency levels (junior / senior / principal)\n• Red flags and green flags\n• Industry-specific methodologies\n• Scoring rubric or evaluation criteria"}
          footer="The AI uses this to recognise expert-level responses, probe mastery, and calibrate question difficulty." />

        {/* Behavior + Settings */}
        <div style={{ background:T.surface, border:`1px solid ${T.border}`, borderRadius:16, padding:"1.35rem", display:"flex", flexDirection:"column", gap:"0.9rem" }}>
          <div style={{ display:"flex", alignItems:"center", gap:9 }}>
            <span style={{ fontSize:"1.05rem" }}>🤖</span>
            <span style={{ fontWeight:500, fontSize:"0.9rem", color:T.text1 }}>AI Behavior & Interview Settings</span>
            <span style={{ marginLeft:"auto", fontSize:"0.66rem", fontWeight:600, letterSpacing:"0.05em", padding:"2px 8px", borderRadius:20, background:T.elevated, color:T.text2, border:`1px solid ${T.border}` }}>Optional</span>
          </div>

          {/* Behavior textarea */}
          <textarea value={behavior} onChange={e => setBehavior(e.target.value)}
            style={{ minHeight:110, background:T.elevated, border:`1px solid ${T.border}`, borderRadius:9, color:T.text1, fontSize:"0.79rem", padding:"0.68rem", resize:"vertical", fontFamily:"inherit", lineHeight:1.65, outline:"none", transition:"border-color .2s" }}
            placeholder="Tone, question style, focus areas, special instructions…"
            onFocus={e => e.target.style.borderColor = T.borderGold}
            onBlur={e => e.target.style.borderColor = T.border} />

          {/* ── Question count configurator ── */}
          <div style={{ background:T.elevated, border:`1px solid ${T.border}`, borderRadius:10, padding:"0.9rem 1.05rem" }}>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:"0.75rem" }}>
              <div>
                <div style={{ fontSize:"0.82rem", fontWeight:500, color:T.text1, marginBottom:3 }}>Number of Questions</div>
                <div style={{ fontSize:"0.71rem", color:T.text3 }}>AI adapts remaining questions based on prior responses · 3 – 20</div>
              </div>
              {/* Stepper */}
              <div style={{ display:"flex", alignItems:"center", flexShrink:0 }}>
                <button onClick={() => setQuestionCount(c => Math.max(3, c - 1))}
                  style={{ width:32, height:32, background:"none", border:`1px solid ${T.border}`, borderRight:"none", borderRadius:"8px 0 0 8px", color:T.text2, cursor:"pointer", fontSize:"1.1rem", display:"flex", alignItems:"center", justifyContent:"center", transition:"all .15s" }}
                  onMouseOver={e => { e.currentTarget.style.background = T.goldMuted; e.currentTarget.style.color = T.gold; }}
                  onMouseOut={e  => { e.currentTarget.style.background = "none";      e.currentTarget.style.color = T.text2; }}>−</button>
                <div style={{ width:44, height:32, background:T.goldMuted, border:`1px solid ${T.borderGold}`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:"0.88rem", fontWeight:700, color:T.gold }}>{questionCount}</div>
                <button onClick={() => setQuestionCount(c => Math.min(20, c + 1))}
                  style={{ width:32, height:32, background:"none", border:`1px solid ${T.border}`, borderLeft:"none", borderRadius:"0 8px 8px 0", color:T.text2, cursor:"pointer", fontSize:"1.1rem", display:"flex", alignItems:"center", justifyContent:"center", transition:"all .15s" }}
                  onMouseOver={e => { e.currentTarget.style.background = T.goldMuted; e.currentTarget.style.color = T.gold; }}
                  onMouseOut={e  => { e.currentTarget.style.background = "none";      e.currentTarget.style.color = T.text2; }}>+</button>
              </div>
            </div>
          </div>

          {/* Voice availability badge */}
          <div style={{ display:"flex", alignItems:"center", gap:8, padding:"0.55rem 0.8rem", background:sttAvail?T.blueMuted:T.elevated, border:`1px solid ${sttAvail?"rgba(96,165,250,.2)":T.border}`, borderRadius:8 }}>
            <IcoVol sz={13} c={sttAvail ? T.blue : T.text3}/>
            <span style={{ fontSize:"0.71rem", color:sttAvail?T.blue:T.text3 }}>
              {sttAvail ? "Voice mode (TTS + STT) available — enable in the interview screen" : "Voice input unavailable in this browser · Chrome/Edge recommended for STT"}
              {ttsAvail && !sttAvail ? " · Text-to-speech only" : ""}
            </span>
          </div>
        </div>
      </div>

      {/* CTA */}
      <div style={{ textAlign:"center" }}>
        <button onClick={startInterview} className="shimmer-btn"
          style={{ position:"relative", overflow:"hidden", background:T.gold, color:T.bg, border:"none", borderRadius:11, padding:"0.88rem 3.5rem", fontSize:"0.9rem", fontWeight:600, cursor:"pointer", fontFamily:"inherit", letterSpacing:"0.02em", transition:"opacity .2s" }}
          onMouseOver={e => e.currentTarget.style.opacity = ".88"}
          onMouseOut={e  => e.currentTarget.style.opacity = "1"}>
          ▶  Begin {questionCount}-Question Adaptive Interview
        </button>
        <p style={{ color:T.text3, fontSize:"0.73rem", marginTop:"0.7rem" }}>
          Resume and Job Requirements required · Questions adapt dynamically based on each response
        </p>
        {uiError && (
          <p style={{ color: T.red, fontSize: "0.78rem", marginTop: "0.75rem" }}>
            {uiError}
          </p>
        )}
      </div>
    </div>
  );

  // ╔══════════════════════════════════════════════════════════════════════════╗
  // ║  STARTING PHASE                                                         ║
  // ╚══════════════════════════════════════════════════════════════════════════╝
  if (phase === "starting") return (
    <div style={{ minHeight:"100vh", background:T.bg, color:T.text1, fontFamily:"'DM Sans',sans-serif", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:"2rem" }}>
      <style>{CSS}</style>
      <div style={{ position:"relative", width:64, height:64 }}>
        <div style={{ position:"absolute", inset:0, borderRadius:"50%", border:`2px solid ${T.border}` }}/>
        <div style={{ position:"absolute", inset:0, borderRadius:"50%", border:"2px solid transparent", borderTopColor:T.gold, animation:"spin .85s linear infinite" }}/>
        <div style={{ position:"absolute", inset:8, borderRadius:"50%", background:T.goldMuted, display:"flex", alignItems:"center", justifyContent:"center" }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={T.gold} strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 10-16 0"/></svg>
        </div>
      </div>
      <div style={{ textAlign:"center" }}>
        <p style={{ fontFamily:"'Cormorant Garamond',serif", fontSize:"1.5rem", fontWeight:600, marginBottom:"0.55rem" }}>Preparing Adaptive Interview</p>
        <p style={{ color:T.text2, fontSize:"0.83rem", lineHeight:1.75 }}>
          Analysing resume · Crafting {questionCount} adaptive questions
          {expertKnowledge.trim() ? "\nCalibrating against expert knowledge…" : ""}
        </p>
      </div>
    </div>
  );

  // ╔══════════════════════════════════════════════════════════════════════════╗
  // ║  INTERVIEW PHASE                                                        ║
  // ╚══════════════════════════════════════════════════════════════════════════╝
  if (phase === "interview") {
    const total    = meta.questionCount || questionCount;
    const progress = Math.min((qaLog.length / total) * 100, 100);
    const canSend  = !!inputText.trim() && !isLoading && !done;

    return (
      <div style={{ height:"100vh", background:T.bg, color:T.text1, fontFamily:"'DM Sans',sans-serif", display:"flex", flexDirection:"column" }}>
        <style>{CSS}</style>

        {/* ── Top bar ── */}
        <div style={{ background:T.surface, borderBottom:`1px solid ${T.border}`, padding:"0.62rem 1.25rem", display:"flex", alignItems:"center", gap:11, flexShrink:0, flexWrap:"wrap" }}>

          {/* Live indicator */}
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            <div style={{ width:8, height:8, borderRadius:"50%", background:T.green, boxShadow:`0 0 7px ${T.green}` }}/>
            <span style={{ fontFamily:"'Cormorant Garamond',serif", fontSize:"1.05rem", fontWeight:600 }}>Live Interview</span>
          </div>
          <span style={{ color:T.text3 }}>·</span>
          <span style={{ color:T.text2, fontSize:"0.77rem", maxWidth:170, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{meta.jobTitle}</span>
          <span style={{ color:T.text3 }}>·</span>
          <span style={{ color:T.text2, fontSize:"0.77rem" }}>{meta.candidateName}</span>

          {/* Right side controls */}
          <div style={{ display:"flex", alignItems:"center", gap:8, marginLeft:"auto" }}>

            {/* Speaking indicator + stop */}
            {isSpeaking && (
              <button onClick={stopSpeaking} style={{ display:"flex", alignItems:"center", gap:5, background:T.goldMuted, border:`1px solid ${T.borderGold}`, borderRadius:7, padding:"3px 9px", cursor:"pointer", color:T.gold, fontSize:"0.71rem" }}>
                <span style={{ display:"inline-flex", gap:1.5, alignItems:"center" }}>
                  <span className="wave-bar" style={{ background:T.gold }}/>
                  <span className="wave-bar" style={{ background:T.gold }}/>
                  <span className="wave-bar" style={{ background:T.gold }}/>
                  <span className="wave-bar" style={{ background:T.gold }}/>
                  <span className="wave-bar" style={{ background:T.gold }}/>
                </span>
                Stop ■
              </button>
            )}

            {/* Progress */}
            <span style={{ color:T.text2, fontSize:"0.73rem" }}>Q {Math.min(qaLog.length+1, total)} / {total}</span>
            <div style={{ width:76, height:3, background:T.elevated, borderRadius:2, overflow:"hidden" }}>
              <div style={{ width:`${progress}%`, height:"100%", background:T.gold, borderRadius:2, transition:"width .6s ease" }}/>
            </div>

            {/* Voice toggle */}
            {(sttAvail || ttsAvail) && (
              <button onClick={toggleVoice}
                style={{ display:"flex", alignItems:"center", gap:5, background:voiceMode?T.goldMuted:T.elevated, border:`1px solid ${voiceMode?T.borderGold:T.border}`, borderRadius:8, padding:"5px 10px", cursor:"pointer", color:voiceMode?T.gold:T.text2, fontSize:"0.72rem", fontWeight:voiceMode?600:400, transition:"all .2s" }}>
                {voiceMode ? <IcoVol sz={13} c={T.gold}/> : <IcoVolOff sz={13} c={T.text2}/>}
                {voiceMode ? "Voice ON" : "Voice"}
              </button>
            )}

            {/* Auto-listen toggle */}
            {voiceMode && sttAvail && (
              <button onClick={() => setAutoListen(p => !p)} title="Auto-listen after AI finishes speaking"
                style={{ background:autoListen?T.blueMuted:T.elevated, border:`1px solid ${autoListen?"rgba(96,165,250,.25)":T.border}`, borderRadius:8, padding:"5px 9px", cursor:"pointer", color:autoListen?T.blue:T.text2, fontSize:"0.71rem", transition:"all .2s" }}>
                Auto ↺
              </button>
            )}
          </div>
        </div>

        {/* ── Message list ── */}
        <div className="chat-scroll" style={{ flex:1, overflowY:"auto", padding:"1.4rem", display:"flex", flexDirection:"column", gap:"1rem", maxWidth:800, width:"100%", margin:"0 auto", alignSelf:"stretch" }}>
          {displayMsgs.map(msg => (
            <div key={msg.id} className="fade-up" style={{ display:"flex", gap:11, flexDirection:msg.role==="user"?"row-reverse":"row", alignItems:"flex-start" }}>

              {/* Avatar — click to replay TTS */}
              <div onClick={() => msg.role === "assistant" && voiceMode && speakText(msg.content)} title={msg.role==="assistant"&&voiceMode?"Replay":""}
                style={{ width:34, height:34, borderRadius:"50%", flexShrink:0, background:msg.role==="assistant"?T.goldMuted:T.elevated, border:`1px solid ${msg.role==="assistant"?T.borderGold:T.border}`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:"0.64rem", fontWeight:600, color:msg.role==="assistant"?T.gold:T.text2, marginTop:2, cursor:msg.role==="assistant"&&voiceMode?"pointer":"default", transition:"opacity .15s" }}
                onMouseOver={e => { if (msg.role==="assistant"&&voiceMode) e.currentTarget.style.opacity=".65"; }}
                onMouseOut={e  => e.currentTarget.style.opacity = "1"}>
                {msg.role === "assistant" ? "AI" : "You"}
              </div>

              {/* Bubble */}
              <div style={{ maxWidth:"78%", background:msg.role==="assistant"?"#0f1435":"#111d3e", border:`1px solid ${msg.role==="assistant"?T.borderGold:T.border}`, borderRadius:msg.role==="assistant"?"4px 14px 14px 14px":"14px 4px 14px 14px", padding:"0.86rem 1.1rem", fontSize:"0.86rem", lineHeight:1.78, color:T.text1, whiteSpace:"pre-wrap" }}>
                {msg.content}
                <div style={{ fontSize:"0.63rem", color:T.text3, marginTop:"0.42rem", textAlign:msg.role==="user"?"right":"left" }}>
                  {new Date(msg.timestamp).toLocaleTimeString("en-US",{hour:"2-digit",minute:"2-digit"})}
                  {voiceMode && msg.role==="assistant" && <span style={{ marginLeft:5, color:T.gold, opacity:.55 }}> 🔊</span>}
                </div>
              </div>
            </div>
          ))}

          {/* Typing dots */}
          {isLoading && (
            <div className="fade-in" style={{ display:"flex", gap:11, alignItems:"flex-start" }}>
              <div style={{ width:34, height:34, borderRadius:"50%", background:T.goldMuted, border:`1px solid ${T.borderGold}`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:"0.64rem", fontWeight:600, color:T.gold }}>AI</div>
              <div style={{ background:"#0f1435", border:`1px solid ${T.borderGold}`, borderRadius:"4px 14px 14px 14px", padding:"0.88rem 1.1rem", display:"flex", gap:6, alignItems:"center" }}>
                <div className="dot1" style={{ width:6, height:6, borderRadius:"50%", background:T.gold }}/>
                <div className="dot2" style={{ width:6, height:6, borderRadius:"50%", background:T.gold }}/>
                <div className="dot3" style={{ width:6, height:6, borderRadius:"50%", background:T.gold }}/>
              </div>
            </div>
          )}

          {/* Done banner */}
          {done && (
            <div className="fade-up" style={{ background:T.greenMuted, border:"1px solid rgba(63,214,138,.22)", borderRadius:14, padding:"1.4rem", textAlign:"center", marginTop:"0.5rem" }}>
              <div style={{ fontSize:"1.4rem", marginBottom:"0.4rem" }}>✓</div>
              <p style={{ color:T.green, fontFamily:"'Cormorant Garamond',serif", fontSize:"1.1rem", fontWeight:600, marginBottom:"0.4rem" }}>Interview Complete</p>
              <p style={{ color:T.text2, fontSize:"0.79rem", marginBottom:"1.1rem" }}>All {qaLog.length} adaptive questions asked and recorded.</p>
              <button onClick={() => setPhase("summary")} style={{ background:T.green, color:T.bg, border:"none", borderRadius:9, padding:"0.62rem 1.8rem", fontWeight:600, fontSize:"0.82rem", cursor:"pointer", fontFamily:"inherit" }}>View Summary →</button>
            </div>
          )}
          <div ref={chatEndRef}/>
        </div>

        {/* ── Input bar ── */}
        {!done && (
          <div style={{ borderTop:`1px solid ${T.border}`, padding:"0.85rem 1.25rem", background:T.surface, flexShrink:0 }}>
            <div style={{ maxWidth:800, margin:"0 auto" }}>
              <div style={{ display:"flex", gap:7, alignItems:"flex-end" }}>

                {/* Mic button */}
                {sttAvail && (
                  <button onClick={toggleListening} className={isListening?"mic-glow":""} title={isListening?"Stop recording":"Start voice input"}
                    style={{ width:44, height:44, borderRadius:11, flexShrink:0, border:"none", cursor:"pointer", transition:"all .2s", display:"flex", alignItems:"center", justifyContent:"center", background:isListening?T.red:T.elevated, color:isListening?"#fff":T.text2 }}>
                    {isListening ? <IcoMicOff sz={18} c="#fff"/> : <IcoMic sz={18} c={T.text2}/>}
                  </button>
                )}

                {/* Textarea */}
                <div style={{ flex:1, position:"relative" }}>
                  <textarea ref={inputRef} value={inputText} onChange={e => setInputText(e.target.value)} onKeyDown={onKey}
                    placeholder={isListening ? "Listening… speak now — press Enter when done" : voiceMode ? "Type or tap the mic to respond…  (Enter to send)" : "Type your response…  (Enter to send · Shift+Enter for new line)"}
                    rows={2} disabled={isLoading}
                    style={{ width:"100%", background:isListening?"rgba(239,68,68,.06)":T.elevated, border:`1px solid ${isListening?T.red:T.border}`, borderRadius:11, color:T.text1, fontSize:"0.85rem", padding:"0.7rem 1rem", fontFamily:"inherit", resize:"none", lineHeight:1.65, outline:"none", transition:"all .2s", opacity:isLoading?.5:1 }}
                    onFocus={e => { if (!isListening) e.target.style.borderColor = T.borderGold; }}
                    onBlur={e  => { if (!isListening) e.target.style.borderColor = T.border; }} />
                  {/* Interim transcript */}
                  {interimText && (
                    <div style={{ position:"absolute", bottom:"0.45rem", left:"1rem", right:"1rem", fontSize:"0.76rem", color:"rgba(239,68,68,.65)", pointerEvents:"none", fontStyle:"italic", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                      {interimText}
                    </div>
                  )}
                </div>

                {/* Send */}
                <button onClick={sendMessage} disabled={!canSend}
                  style={{ width:44, height:44, borderRadius:11, flexShrink:0, border:"none", cursor:canSend?"pointer":"not-allowed", background:canSend?T.gold:T.elevated, color:canSend?T.bg:T.text3, transition:"all .2s", display:"flex", alignItems:"center", justifyContent:"center" }}>
                  <IcoSend sz={16}/>
                </button>
              </div>

              {/* Status row */}
              <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginTop:"0.38rem" }}>
                <p style={{ fontSize:"0.65rem", color:isListening?T.red:T.text3 }}>
                  {isListening ? "● Recording — click mic or press Enter to send" : `${meta.id} · Adaptive Round 1 · ${total} questions`}
                </p>
                {isListening && inputText && (
                  <button onClick={sendMessage} style={{ background:"none", border:`1px solid ${T.red}`, borderRadius:6, padding:"2px 9px", color:T.red, fontSize:"0.68rem", cursor:"pointer", fontFamily:"inherit" }}>Send ↵</button>
                )}
              </div>
              {uiError && (
                <p style={{ fontSize: "0.72rem", color: T.red, marginTop: "0.35rem" }}>
                  {uiError}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ╔══════════════════════════════════════════════════════════════════════════╗
  // ║  SUMMARY PHASE                                                          ║
  // ╚══════════════════════════════════════════════════════════════════════════╝
  if (phase === "summary") {
    const dt = new Date(meta.startTime);
    return (
      <div style={{ minHeight:"100vh", background:T.bg, color:T.text1, fontFamily:"'DM Sans',sans-serif", padding:"2.5rem 1.5rem" }}>
        <style>{CSS}</style>
        <div style={{ maxWidth:840, margin:"0 auto" }}>

          {/* Header */}
          <div style={{ textAlign:"center", marginBottom:"2.75rem" }} className="fade-up">
            <div style={{ display:"inline-flex", alignItems:"center", gap:8, background:T.greenMuted, border:"1px solid rgba(63,214,138,.22)", borderRadius:20, padding:"4px 14px", marginBottom:"1.2rem" }}>
              <div style={{ width:7, height:7, borderRadius:"50%", background:T.green }}/>
              <span style={{ color:T.green, fontSize:"0.71rem", fontWeight:600, letterSpacing:"0.04em" }}>Interview Completed</span>
            </div>
            <h1 style={{ fontFamily:"'Cormorant Garamond',serif", fontSize:"2.15rem", fontWeight:700, letterSpacing:"0.01em", marginBottom:"0.45rem" }}>Interview Summary</h1>
            <p style={{ color:T.text2, fontSize:"0.83rem" }}>Round 1 Adaptive AI-Led Screening · TechUnity, Inc.</p>
          </div>

          {/* Metadata card */}
          <div style={{ background:T.surface, border:`1px solid ${T.borderGold}`, borderRadius:16, padding:"1.4rem 1.65rem", marginBottom:"1.6rem" }} className="fade-up">
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))", gap:"1.15rem" }}>
              {[
                { label:"Interview ID",    value:meta.id },
                { label:"Date",            value:dt.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"}) },
                { label:"Time",            value:dt.toLocaleTimeString("en-US",{hour:"2-digit",minute:"2-digit"}) },
                { label:"Position",        value:meta.jobTitle?.substring(0,38) },
                { label:"Candidate",       value:meta.candidateName?.substring(0,38) },
                { label:"Questions",       value:`${qaLog.length} / ${meta.questionCount}` },
                { label:"Grounding",       value:meta.hasExpertKnowledge?"✓ Applied":"—" },
                { label:"Engine",          value:"Adaptive · AI-Led" },
              ].map(item => (
                <div key={item.label}>
                  <div style={{ fontSize:"0.63rem", color:T.text3, textTransform:"uppercase", letterSpacing:"0.07em", marginBottom:4 }}>{item.label}</div>
                  <div style={{ fontSize:"0.84rem", fontWeight:500, color:item.value==="✓ Applied"?T.green:T.text1 }}>{item.value}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Q&A */}
          <div style={{ marginBottom:"1.7rem" }} className="fade-up">
            <div style={{ display:"flex", alignItems:"center", gap:11, marginBottom:"1.1rem" }}>
              <div style={{ width:4, height:20, background:T.gold, borderRadius:2 }}/>
              <h2 style={{ fontFamily:"'Cormorant Garamond',serif", fontSize:"1.3rem", fontWeight:600 }}>Questions & Responses</h2>
              <span style={{ background:T.goldMuted, color:T.gold, border:`1px solid ${T.borderGold}`, fontSize:"0.69rem", fontWeight:600, padding:"2px 9px", borderRadius:20 }}>{qaLog.length} pairs</span>
            </div>
            <div style={{ display:"flex", flexDirection:"column", gap:"0.9rem" }}>
              {qaLog.length === 0
                ? <div style={{ textAlign:"center", color:T.text2, padding:"2.5rem", background:T.surface, borderRadius:14, border:`1px solid ${T.border}` }}>No Q&A pairs recorded.</div>
                : qaLog.map(qa => (
                  <div key={qa.number} className="qa-card" style={{ background:T.surface, border:`1px solid ${T.border}`, borderRadius:14, overflow:"hidden" }}>
                    <div style={{ background:T.goldMuted2, borderBottom:`1px solid ${T.borderGold}`, padding:"0.8rem 1.2rem", display:"flex", gap:10, alignItems:"flex-start" }}>
                      <div style={{ width:22, height:22, borderRadius:"50%", background:T.gold, color:T.bg, display:"flex", alignItems:"center", justifyContent:"center", fontSize:"0.63rem", fontWeight:700, flexShrink:0, marginTop:1 }}>Q{qa.number}</div>
                      <p style={{ margin:0, fontSize:"0.84rem", lineHeight:1.72, color:T.text1, fontWeight:500 }}>{qa.question}</p>
                    </div>
                    <div style={{ padding:"0.8rem 1.2rem", display:"flex", gap:10, alignItems:"flex-start" }}>
                      <div style={{ width:22, height:22, borderRadius:"50%", background:T.elevated, border:`1px solid ${T.border}`, color:T.text2, display:"flex", alignItems:"center", justifyContent:"center", fontSize:"0.58rem", fontWeight:700, flexShrink:0, marginTop:1 }}>A</div>
                      <p style={{ margin:0, fontSize:"0.83rem", lineHeight:1.78, color:T.text2, whiteSpace:"pre-wrap" }}>{qa.answer}</p>
                    </div>
                  </div>
                ))
              }
            </div>
          </div>

          {/* Full log accordion */}
          <details style={{ background:T.surface, border:`1px solid ${T.border}`, borderRadius:14, marginBottom:"1.7rem", overflow:"hidden" }} className="fade-up">
            <summary style={{ padding:"0.9rem 1.2rem", cursor:"pointer", fontSize:"0.82rem", fontWeight:500, color:T.text2, display:"flex", alignItems:"center", gap:10 }}>
              <span style={{ color:T.gold, fontSize:"0.68rem" }}>▶</span>
              Full Conversation Transcript
              <span style={{ marginLeft:"auto", fontSize:"0.68rem", color:T.text3 }}>{displayMsgs.length} messages</span>
            </summary>
            <div style={{ borderTop:`1px solid ${T.border}`, padding:"1.15rem 1.2rem", display:"flex", flexDirection:"column", gap:"0.85rem" }}>
              {displayMsgs.map(msg => (
                <div key={msg.id} style={{ display:"flex", gap:10 }}>
                  <span style={{ fontSize:"0.67rem", fontWeight:700, color:msg.role==="assistant"?T.gold:T.text2, flexShrink:0, paddingTop:2, width:30, textAlign:"right" }}>{msg.role==="assistant"?"AI":"You"}</span>
                  <p style={{ margin:0, fontSize:"0.8rem", lineHeight:1.78, color:T.text2, whiteSpace:"pre-wrap" }}>{msg.content}</p>
                </div>
              ))}
            </div>
          </details>

          {/* Actions */}
          <div style={{ display:"flex", gap:"1rem", justifyContent:"center", flexWrap:"wrap" }} className="fade-up">
            <button onClick={downloadTranscript}
              style={{ background:T.gold, color:T.bg, border:"none", borderRadius:11, padding:"0.8rem 2.2rem", fontWeight:600, fontSize:"0.86rem", cursor:"pointer", fontFamily:"inherit", display:"flex", alignItems:"center", gap:8, transition:"opacity .2s" }}
              onMouseOver={e => e.currentTarget.style.opacity=".88"} onMouseOut={e => e.currentTarget.style.opacity="1"}>
              <IcoDl sz={15}/> Download Transcript (.txt)
            </button>
            <button onClick={reset}
              style={{ background:"transparent", color:T.text2, border:`1px solid ${T.border}`, borderRadius:11, padding:"0.8rem 2.2rem", fontWeight:500, fontSize:"0.86rem", cursor:"pointer", fontFamily:"inherit", transition:"border-color .2s" }}
              onMouseOver={e => e.currentTarget.style.borderColor = T.borderGold}
              onMouseOut={e  => e.currentTarget.style.borderColor = T.border}>
              ← New Interview
            </button>
          </div>

          <p style={{ textAlign:"center", color:T.text3, fontSize:"0.68rem", marginTop:"2rem" }}>
            AI Assistant Job Interviewer · TechUnity, Inc. · POC v2.0 · Adaptive Engine · Powered by Google Gemini (Claude in POC)
          </p>
        </div>
      </div>
    );
  }

  return null;
}
