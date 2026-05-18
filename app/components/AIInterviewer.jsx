"use client";

import { useState, useRef, useEffect } from "react";

// ─── CSS ────────────────────────────────────────────────────────────────────
const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400&family=DM+Sans:opsz,wght@9..40,300;9..40,400;9..40,500;9..40,600&display=swap');
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #07091a; }
  @keyframes fadeUp { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
  @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes pulse3 { 0%,100% { opacity:0.25; transform:scale(0.85); } 50% { opacity:1; transform:scale(1); } }
  @keyframes shimmer { 0% { transform:translateX(-100%); } 100% { transform:translateX(200%); } }
  .fade-up { animation: fadeUp 0.4s ease forwards; }
  .fade-in { animation: fadeIn 0.3s ease forwards; }
  .dot1 { animation: pulse3 1.2s ease-in-out infinite; }
  .dot2 { animation: pulse3 1.2s ease-in-out 0.2s infinite; }
  .dot3 { animation: pulse3 1.2s ease-in-out 0.4s infinite; }
  .chat-scroll::-webkit-scrollbar { width: 4px; }
  .chat-scroll::-webkit-scrollbar-track { background: transparent; }
  .chat-scroll::-webkit-scrollbar-thumb { background: #1e2145; border-radius: 2px; }
  .shimmer-btn::after { content:''; position:absolute; inset:0; transform:translateX(-100%); background:linear-gradient(90deg,transparent,rgba(255,255,255,0.08),transparent); animation: shimmer 2.5s ease-in-out infinite; }
  details summary::-webkit-details-marker { display: none; }
  .qa-card { transition: transform 0.15s ease; }
  .qa-card:hover { transform: translateY(-1px); }
`;

// ─── THEME ──────────────────────────────────────────────────────────────────
const T = {
  bg:          "#07091a",
  surface:     "#0c0f26",
  elevated:    "#12163a",
  border:      "rgba(255,255,255,0.055)",
  borderGold:  "rgba(204,148,52,0.22)",
  gold:        "#cc9434",
  goldBright:  "#e5a83a",
  goldMuted:   "rgba(204,148,52,0.1)",
  goldMuted2:  "rgba(204,148,52,0.06)",
  text1:       "#dce0f8",
  text2:       "#6e7ba8",
  text3:       "#333a5e",
  green:       "#3fd68a",
  greenMuted:  "rgba(63,214,138,0.12)",
  red:         "#f87171",
  redMuted:    "rgba(248,113,113,0.12)",
};

// ─── HELPERS ────────────────────────────────────────────────────────────────
function buildSystemPrompt(jobReq, resume, behavior) {
  return `You are a professional AI Job Interviewer at TechUnity Inc., conducting a Round 1 screening interview.

BEHAVIORAL GUIDELINES:
${behavior}

JOB REQUIREMENTS:
${jobReq}

CANDIDATE RESUME / CV:
${resume}

INTERVIEW PROTOCOL — FOLLOW EXACTLY:
1. When the conversation begins (triggered by [BEGIN]), greet the candidate warmly by name (extracted from their CV) and introduce yourself as the AI Interviewer
2. Generate exactly 6 targeted, insightful interview questions based on the job requirements and candidate background
3. Ask ONE question per turn — NEVER ask multiple questions at once
4. After each candidate response, give a brief acknowledgment (1 sentence) before asking the next question
5. Each question MUST begin on its own line starting with exactly: QUESTION: (this is required for automated Q&A tracking)
6. After the candidate answers the 6th question, close the interview professionally, thank the candidate, and explain that results will be shared by the hiring team
7. End your final closing message with exactly: [INTERVIEW_COMPLETE]

TONE: Professional, warm, encouraging. Keep it conversational — this is a screening interview, not an interrogation.`;
}

function extractQuestion(text) {
  const m = text.match(/QUESTION:\s*(.+?)(?=\n\nQUESTION:|\n\n[A-Z]|$)/s);
  return m ? m[1].trim() : text.replace(/\[INTERVIEW_COMPLETE\]/g, "").trim().substring(0, 400);
}

function guessName(text) {
  const lines = text.split("\n").map(l => l.trim()).filter(Boolean);
  return lines[0]?.substring(0, 48) || "Candidate";
}

function guessTitle(text) {
  const lines = text.split("\n").map(l => l.trim()).filter(Boolean);
  return lines[0]?.substring(0, 56) || "Open Position";
}

function buildTranscript(meta, qaLog, displayMsgs) {
  const EQ = "═".repeat(66);
  const LN = "─".repeat(66);
  const dt = new Date(meta.startTime);
  const rows = [
    EQ,
    "         AI JOB INTERVIEWER  —  INTERVIEW TRANSCRIPT",
    "                        TechUnity, Inc.",
    EQ,
    "",
    `  Interview ID  :  ${meta.id}`,
    `  Date          :  ${dt.toLocaleDateString("en-US",{weekday:"long",year:"numeric",month:"long",day:"numeric"})}`,
    `  Time          :  ${dt.toLocaleTimeString("en-US",{hour:"2-digit",minute:"2-digit",timeZoneName:"short"})}`,
    `  Position      :  ${meta.jobTitle}`,
    `  Candidate     :  ${meta.candidateName}`,
    `  Round         :  Round 1 — AI-Led Screening`,
    `  Questions     :  ${qaLog.length} / 6 completed`,
    "",
    EQ,
    "                     QUESTIONS & RESPONSES",
    EQ,
    "",
    ...qaLog.flatMap((qa, i) => [
      `  Q${i+1}. ${qa.question}`,
      "",
      `  RESPONSE:`,
      `  ${qa.answer.replace(/\n/g, "\n  ")}`,
      "",
      LN,
      "",
    ]),
    EQ,
    "                      FULL CONVERSATION LOG",
    EQ,
    "",
    ...displayMsgs.flatMap(m => [
      `  [${m.role === "assistant" ? "INTERVIEWER" : "CANDIDATE  "}]  ${new Date(m.timestamp).toLocaleTimeString()}`,
      `  ${m.content.replace(/\n/g, "\n  ")}`,
      "",
    ]),
    EQ,
    "  Generated by AI Assistant Job Interviewer — TechUnity, Inc.",
    EQ,
  ];
  return rows.join("\n");
}

// ─── UPLOAD PANEL ────────────────────────────────────────────────────────────
function UploadPanel({ label, badge, icon, value, onChange, placeholder, error, children }) {
  const [tab, setTab] = useState("paste");
  const [drag, setDrag] = useState(false);
  const hasValue = value.trim().length > 0;

  const readFile = (file) => {
    const reader = new FileReader();
    reader.onload = (e) => { onChange(e.target.result); setTab("paste"); };
    reader.readAsText(file);
  };
  const openPicker = () => {
    const el = document.createElement("input");
    el.type = "file"; el.accept = ".txt,.md,.text,.rtf,.csv";
    el.onchange = (e) => { if (e.target.files[0]) readFile(e.target.files[0]); };
    el.click();
  };

  return (
    <div style={{ background: T.surface, border: `1px solid ${error ? "rgba(248,113,113,0.35)" : T.border}`, borderRadius: 16, padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1rem", transition: "border-color 0.2s" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{ fontSize: "1.1rem" }}>{icon}</span>
        <span style={{ fontWeight: 500, fontSize: "0.92rem", color: T.text1 }}>{label}</span>
        {badge && (
          <span style={{ fontSize: "0.68rem", fontWeight: 600, letterSpacing: "0.05em", padding: "2px 9px", borderRadius: 20, background: badge === "Required" ? T.goldMuted : T.elevated, color: badge === "Required" ? T.gold : T.text2, border: `1px solid ${badge === "Required" ? T.borderGold : T.border}` }}>
            {badge}
          </span>
        )}
        {hasValue && (
          <span style={{ marginLeft: "auto", fontSize: "0.7rem", background: T.greenMuted, color: T.green, padding: "2px 9px", borderRadius: 20, border: "1px solid rgba(63,214,138,0.2)", fontWeight: 500 }}>
            ✓ Loaded
          </span>
        )}
      </div>

      <div style={{ display: "flex", borderBottom: `1px solid ${T.border}`, gap: 0 }}>
        {["paste","upload"].map(t => (
          <button key={t} onClick={() => setTab(t)} style={{ background: "none", border: "none", borderBottom: tab === t ? `2px solid ${T.gold}` : "2px solid transparent", padding: "5px 12px", marginBottom: -1, fontSize: "0.76rem", fontWeight: tab === t ? 600 : 400, color: tab === t ? T.gold : T.text2, cursor: "pointer", fontFamily: "inherit", transition: "all 0.15s" }}>
            {t === "paste" ? "✎  Paste / Type" : "↑  Upload File"}
          </button>
        ))}
      </div>

      {tab === "paste" ? (
        <textarea
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          style={{ minHeight: children ? 100 : 150, background: T.elevated, border: `1px solid ${T.border}`, borderRadius: 9, color: T.text1, fontSize: "0.81rem", padding: "0.75rem", resize: "vertical", fontFamily: "inherit", lineHeight: 1.65, outline: "none", transition: "border-color 0.2s" }}
          onFocus={e => e.target.style.borderColor = T.borderGold}
          onBlur={e => e.target.style.borderColor = T.border}
        />
      ) : (
        <div
          onDragOver={e => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={e => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) readFile(f); }}
          onClick={openPicker}
          style={{ minHeight: 150, background: drag ? "rgba(204,148,52,0.07)" : T.elevated, border: `2px dashed ${drag ? T.gold : T.border}`, borderRadius: 9, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, cursor: "pointer", transition: "all 0.2s", padding: "1rem" }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={drag ? T.gold : T.text2} strokeWidth="1.5" strokeLinecap="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
          </svg>
          <p style={{ color: T.text2, fontSize: "0.81rem", textAlign: "center", lineHeight: 1.6 }}>Drop a .txt file here<br/><span style={{ color: T.text3, fontSize: "0.73rem" }}>or click to browse</span></p>
        </div>
      )}

      {children}
      {error && <p style={{ color: T.red, fontSize: "0.74rem" }}>{error}</p>}
    </div>
  );
}

// ─── MAIN APP ────────────────────────────────────────────────────────────────
export default function AIInterviewer() {
  const [phase, setPhase]             = useState("setup");
  const [resume, setResume]           = useState("");
  const [jobReq, setJobReq]           = useState("");
  const [behavior, setBehavior]       = useState(
    "Be professional, warm, and encouraging. Use the STAR method (Situation, Task, Action, Result) for behavioral questions where appropriate. Focus on both technical competencies and cultural alignment. Probe for specific examples and measurable outcomes. Keep a positive, conversational tone throughout. Adapt follow-up depth based on the candidate's responses."
  );
  const [displayMsgs, setDisplayMsgs] = useState([]);
  const [apiMsgs, setApiMsgs]         = useState([]);
  const [qaLog, setQaLog]             = useState([]);
  const [pendingQ, setPendingQ]       = useState("");
  const [inputText, setInputText]     = useState("");
  const [isLoading, setIsLoading]     = useState(false);
  const [done, setDone]               = useState(false);
  const [meta, setMeta]               = useState({});
  const [errors, setErrors]           = useState({});

  const chatEndRef = useRef(null);
  const inputRef   = useRef(null);

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [displayMsgs, isLoading]);
  useEffect(() => { if (phase === "interview" && !isLoading) inputRef.current?.focus(); }, [phase, isLoading]);

  // ── Validation ──────────────────────────────────────────────────────────────
  const validate = () => {
    const e = {};
    if (!resume.trim()) e.resume = "Candidate resume is required to generate interview questions.";
    if (!jobReq.trim())  e.jobReq  = "Job requirements are required to tailor the interview.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  // ── Start interview ─────────────────────────────────────────────────────────
  const startInterview = async () => {
    if (!validate()) return;
    setPhase("starting");

    const newMeta = {
      startTime:     new Date().toISOString(),
      id:            `INT-${Date.now().toString(36).toUpperCase()}`,
      jobTitle:      guessTitle(jobReq),
      candidateName: guessName(resume),
    };
    setMeta(newMeta);

    const sysPrompt = buildSystemPrompt(jobReq, resume, behavior);
    const initMsg   = { role: "user", content: "[BEGIN]" };

    try {
      const res  = await fetch("/api/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: "claude-sonnet-4-20250514", max_tokens: 1000, system: sysPrompt, messages: [initMsg] }),
      });
      const data = await res.json();
      const aiText = data.content[0].text;

      const aiMsg = { id: "ai-0", role: "assistant", content: aiText, timestamp: new Date().toISOString() };
      setDisplayMsgs([aiMsg]);
      setApiMsgs([initMsg, { role: "assistant", content: aiText }]);
      setPendingQ(extractQuestion(aiText));
      setPhase("interview");
    } catch (err) {
      console.error(err);
      setPhase("setup");
      alert("Connection error. Please check your network and try again.");
    }
  };

  // ── Send message ────────────────────────────────────────────────────────────
  const sendMessage = async () => {
    if (!inputText.trim() || isLoading || done) return;
    const text  = inputText.trim();
    const ts    = new Date().toISOString();

    if (pendingQ) {
      setQaLog(prev => [...prev, { number: prev.length + 1, question: pendingQ, answer: text, timestamp: ts }]);
      setPendingQ("");
    }

    const uMsg = { id: `u-${Date.now()}`, role: "user", content: text, timestamp: ts };
    const newDisplay = [...displayMsgs, uMsg];
    const newApi     = [...apiMsgs, { role: "user", content: text }];
    setDisplayMsgs(newDisplay);
    setApiMsgs(newApi);
    setInputText("");
    setIsLoading(true);

    try {
      const sysPrompt = buildSystemPrompt(jobReq, resume, behavior);
      const res  = await fetch("/api/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: "claude-sonnet-4-20250514", max_tokens: 1000, system: sysPrompt, messages: newApi }),
      });
      const data     = await res.json();
      const aiRaw    = data.content[0].text;
      const isEnd    = aiRaw.includes("[INTERVIEW_COMPLETE]");
      const aiClean  = aiRaw.replace(/\[INTERVIEW_COMPLETE\]/g, "").trim();

      const aiMsg = { id: `ai-${Date.now()}`, role: "assistant", content: aiClean, timestamp: new Date().toISOString() };
      setDisplayMsgs(prev => [...prev, aiMsg]);
      setApiMsgs(prev => [...prev, { role: "assistant", content: aiClean }]);

      if (isEnd) setDone(true);
      else setPendingQ(extractQuestion(aiClean));
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } };

  const downloadTranscript = () => {
    const content = buildTranscript(meta, qaLog, displayMsgs);
    const blob    = new Blob([content], { type: "text/plain" });
    const url     = URL.createObjectURL(blob);
    const a       = document.createElement("a");
    a.href = url; a.download = `interview-${meta.id}-${new Date().toISOString().split("T")[0]}.txt`; a.click();
    URL.revokeObjectURL(url);
  };

  const reset = () => {
    setPhase("setup"); setDisplayMsgs([]); setApiMsgs([]);
    setQaLog([]); setDone(false); setMeta({}); setErrors({});
    setPendingQ(""); setInputText("");
  };

  // ╔══════════════════════════════════════════════════════════════════════════╗
  // ║  SETUP PHASE                                                            ║
  // ╚══════════════════════════════════════════════════════════════════════════╝
  if (phase === "setup") return (
    <div style={{ minHeight: "100vh", background: T.bg, color: T.text1, fontFamily: "'DM Sans', sans-serif", padding: "2.5rem 1.5rem" }}>
      <style>{CSS}</style>

      {/* ── Masthead ── */}
      <div style={{ textAlign: "center", marginBottom: "3rem" }} className="fade-up">
        <div style={{ display: "inline-flex", alignItems: "center", gap: 10, marginBottom: "1.25rem" }}>
          <div style={{ width: 44, height: 44, borderRadius: 12, background: T.gold, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={T.bg} strokeWidth="2.2" strokeLinecap="round">
              <circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 10-16 0"/>
              <path d="M17 11l2 2 4-4" strokeWidth="2"/>
            </svg>
          </div>
          <div style={{ textAlign: "left" }}>
            <div style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "1.55rem", fontWeight: 700, lineHeight: 1, letterSpacing: "0.01em" }}>AI Job Interviewer</div>
            <div style={{ fontSize: "0.73rem", color: T.text2, letterSpacing: "0.06em", textTransform: "uppercase", marginTop: 3 }}>TechUnity, Inc. · Round 1 Screening Platform</div>
          </div>
        </div>
        <p style={{ color: T.text2, fontSize: "0.86rem", maxWidth: 500, margin: "0 auto", lineHeight: 1.7 }}>
          Upload a candidate resume and job requirements to generate a tailored AI-led screening interview.
        </p>
      </div>

      {/* ── Upload Grid ── */}
      <div style={{ maxWidth: 980, margin: "0 auto", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "1.25rem", marginBottom: "2rem" }}>

        <UploadPanel label="Candidate Resume / CV" badge="Required" icon="👤" value={resume} onChange={setResume}
          placeholder={"Paste the full CV / resume text here…\n\nTip: Open a PDF, select all, copy, and paste."}
          error={errors.resume} />

        <UploadPanel label="Job Requirements" badge="Required" icon="💼" value={jobReq} onChange={setJobReq}
          placeholder={"Paste the job description or requirements here…\n\nInclude role title, responsibilities, and required skills."}
          error={errors.jobReq} />

        <UploadPanel label="AI Interviewer Behavior" badge="Optional" icon="🤖" value={behavior} onChange={setBehavior}
          placeholder="Describe how the AI should conduct the interview…">
          <p style={{ fontSize: "0.73rem", color: T.text3, lineHeight: 1.6 }}>
            Define tone, question style (STAR, situational, technical), focus areas, and any special instructions. A thoughtful prompt yields a more targeted interview.
          </p>
        </UploadPanel>
      </div>

      {/* ── CTA ── */}
      <div style={{ textAlign: "center" }}>
        <button
          onClick={startInterview}
          className="shimmer-btn"
          style={{ position: "relative", overflow: "hidden", background: T.gold, color: T.bg, border: "none", borderRadius: 11, padding: "0.9rem 3.5rem", fontSize: "0.92rem", fontWeight: 600, cursor: "pointer", fontFamily: "inherit", letterSpacing: "0.02em", transition: "opacity 0.2s" }}
          onMouseOver={e => e.currentTarget.style.opacity = "0.88"}
          onMouseOut={e => e.currentTarget.style.opacity = "1"}>
          ▶  Begin Interview Session
        </button>
        <p style={{ color: T.text3, fontSize: "0.75rem", marginTop: "0.8rem" }}>Resume and Job Requirements are required · Interview consists of 6 AI-generated questions</p>
      </div>
    </div>
  );

  // ╔══════════════════════════════════════════════════════════════════════════╗
  // ║  STARTING / LOADING PHASE                                               ║
  // ╚══════════════════════════════════════════════════════════════════════════╝
  if (phase === "starting") return (
    <div style={{ minHeight: "100vh", background: T.bg, color: T.text1, fontFamily: "'DM Sans', sans-serif", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "2rem" }}>
      <style>{CSS}</style>
      <div style={{ position: "relative", width: 64, height: 64 }}>
        <div style={{ position: "absolute", inset: 0, borderRadius: "50%", border: `2px solid ${T.border}` }}/>
        <div style={{ position: "absolute", inset: 0, borderRadius: "50%", border: `2px solid transparent`, borderTopColor: T.gold, animation: "spin 0.85s linear infinite" }}/>
        <div style={{ position: "absolute", inset: 8, borderRadius: "50%", background: T.goldMuted, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={T.gold} strokeWidth="2" strokeLinecap="round">
            <circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 10-16 0"/>
          </svg>
        </div>
      </div>
      <div style={{ textAlign: "center" }}>
        <p style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "1.5rem", fontWeight: 600, marginBottom: "0.6rem" }}>Preparing the Interview</p>
        <p style={{ color: T.text2, fontSize: "0.84rem", lineHeight: 1.7 }}>Analyzing resume and requirements…<br/>Generating tailored interview questions…</p>
      </div>
    </div>
  );

  // ╔══════════════════════════════════════════════════════════════════════════╗
  // ║  INTERVIEW PHASE                                                        ║
  // ╚══════════════════════════════════════════════════════════════════════════╝
  if (phase === "interview") {
    const qCount   = qaLog.length;
    const total    = 6;
    const progress = Math.min((qCount / total) * 100, 100);

    return (
      <div style={{ height: "100vh", background: T.bg, color: T.text1, fontFamily: "'DM Sans', sans-serif", display: "flex", flexDirection: "column" }}>
        <style>{CSS}</style>

        {/* ── Top bar ── */}
        <div style={{ background: T.surface, borderBottom: `1px solid ${T.border}`, padding: "0.75rem 1.5rem", display: "flex", alignItems: "center", gap: "14px", flexShrink: 0, flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 9, height: 9, borderRadius: "50%", background: T.green, boxShadow: `0 0 8px ${T.green}` }}/>
            <span style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "1.05rem", fontWeight: 600 }}>Live Interview</span>
          </div>
          <span style={{ color: T.text3 }}>·</span>
          <span style={{ color: T.text2, fontSize: "0.8rem", maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{meta.jobTitle}</span>
          <span style={{ color: T.text3 }}>·</span>
          <span style={{ color: T.text2, fontSize: "0.8rem", maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{meta.candidateName}</span>
          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ color: T.text2, fontSize: "0.76rem" }}>Q {Math.min(qCount + 1, total)} / {total}</span>
            <div style={{ width: 90, height: 3, background: T.elevated, borderRadius: 2, overflow: "hidden" }}>
              <div style={{ width: `${progress}%`, height: "100%", background: T.gold, borderRadius: 2, transition: "width 0.6s ease" }}/>
            </div>
          </div>
        </div>

        {/* ── Messages ── */}
        <div className="chat-scroll" style={{ flex: 1, overflowY: "auto", padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1rem", maxWidth: 800, width: "100%", margin: "0 auto", alignSelf: "stretch" }}>
          {displayMsgs.map((msg) => (
            <div key={msg.id} className="fade-up" style={{ display: "flex", gap: 12, flexDirection: msg.role === "user" ? "row-reverse" : "row", alignItems: "flex-start" }}>
              <div style={{ width: 36, height: 36, borderRadius: "50%", flexShrink: 0, background: msg.role === "assistant" ? T.goldMuted : T.elevated, border: `1px solid ${msg.role === "assistant" ? T.borderGold : T.border}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.68rem", fontWeight: 600, color: msg.role === "assistant" ? T.gold : T.text2, marginTop: 2 }}>
                {msg.role === "assistant" ? "AI" : "You"}
              </div>
              <div style={{ maxWidth: "78%", background: msg.role === "assistant" ? "#0f1435" : "#111d3e", border: `1px solid ${msg.role === "assistant" ? T.borderGold : T.border}`, borderRadius: msg.role === "assistant" ? "4px 14px 14px 14px" : "14px 4px 14px 14px", padding: "0.9rem 1.15rem", fontSize: "0.87rem", lineHeight: 1.75, color: T.text1, whiteSpace: "pre-wrap" }}>
                {msg.content}
                <div style={{ fontSize: "0.67rem", color: T.text3, marginTop: "0.5rem", textAlign: msg.role === "user" ? "right" : "left" }}>
                  {new Date(msg.timestamp).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}
                </div>
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="fade-in" style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
              <div style={{ width: 36, height: 36, borderRadius: "50%", background: T.goldMuted, border: `1px solid ${T.borderGold}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.68rem", fontWeight: 600, color: T.gold }}>AI</div>
              <div style={{ background: "#0f1435", border: `1px solid ${T.borderGold}`, borderRadius: "4px 14px 14px 14px", padding: "1rem 1.2rem", display: "flex", gap: 7, alignItems: "center" }}>
                <div className="dot1" style={{ width: 7, height: 7, borderRadius: "50%", background: T.gold }}/>
                <div className="dot2" style={{ width: 7, height: 7, borderRadius: "50%", background: T.gold }}/>
                <div className="dot3" style={{ width: 7, height: 7, borderRadius: "50%", background: T.gold }}/>
              </div>
            </div>
          )}

          {done && (
            <div className="fade-up" style={{ background: T.greenMuted, border: "1px solid rgba(63,214,138,0.22)", borderRadius: 14, padding: "1.5rem", textAlign: "center", marginTop: "0.5rem" }}>
              <div style={{ fontSize: "1.5rem", marginBottom: "0.5rem" }}>✓</div>
              <p style={{ color: T.green, fontFamily: "'Cormorant Garamond', serif", fontSize: "1.15rem", fontWeight: 600, marginBottom: "0.5rem" }}>Interview Complete</p>
              <p style={{ color: T.text2, fontSize: "0.82rem", marginBottom: "1.25rem" }}>All {qaLog.length} questions have been asked and your responses recorded.</p>
              <button onClick={() => setPhase("summary")} style={{ background: T.green, color: T.bg, border: "none", borderRadius: 9, padding: "0.7rem 2rem", fontWeight: 600, fontSize: "0.85rem", cursor: "pointer", fontFamily: "inherit" }}>
                View Interview Summary →
              </button>
            </div>
          )}

          <div ref={chatEndRef}/>
        </div>

        {/* ── Input bar ── */}
        {!done && (
          <div style={{ borderTop: `1px solid ${T.border}`, padding: "1rem 1.5rem", background: T.surface, flexShrink: 0 }}>
            <div style={{ maxWidth: 800, margin: "0 auto", display: "flex", gap: 10, alignItems: "flex-end" }}>
              <textarea
                ref={inputRef}
                value={inputText}
                onChange={e => setInputText(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type your response…  (Enter to send · Shift+Enter for new line)"
                rows={2}
                disabled={isLoading}
                style={{ flex: 1, background: T.elevated, border: `1px solid ${T.border}`, borderRadius: 11, color: T.text1, fontSize: "0.87rem", padding: "0.75rem 1rem", fontFamily: "inherit", resize: "none", lineHeight: 1.65, outline: "none", transition: "border-color 0.2s", opacity: isLoading ? 0.5 : 1 }}
                onFocus={e => e.target.style.borderColor = T.borderGold}
                onBlur={e => e.target.style.borderColor = T.border}
              />
              <button
                onClick={sendMessage}
                disabled={!inputText.trim() || isLoading}
                style={{ background: !inputText.trim() || isLoading ? T.elevated : T.gold, color: !inputText.trim() || isLoading ? T.text3 : T.bg, border: "none", borderRadius: 11, width: 46, height: 46, display: "flex", alignItems: "center", justifyContent: "center", cursor: !inputText.trim() || isLoading ? "not-allowed" : "pointer", transition: "all 0.2s", flexShrink: 0 }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
                </svg>
              </button>
            </div>
            <p style={{ maxWidth: 800, margin: "0.45rem auto 0", fontSize: "0.69rem", color: T.text3 }}>
              Interview ID: {meta.id} · {new Date(meta.startTime).toLocaleString()} · Round 1 AI-Led Screening
            </p>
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
      <div style={{ minHeight: "100vh", background: T.bg, color: T.text1, fontFamily: "'DM Sans', sans-serif", padding: "2.5rem 1.5rem" }}>
        <style>{CSS}</style>

        <div style={{ maxWidth: 820, margin: "0 auto" }}>

          {/* ── Header ── */}
          <div style={{ textAlign: "center", marginBottom: "3rem" }} className="fade-up">
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: T.greenMuted, border: "1px solid rgba(63,214,138,0.22)", borderRadius: 20, padding: "4px 14px", marginBottom: "1.25rem" }}>
              <div style={{ width: 7, height: 7, borderRadius: "50%", background: T.green }}/>
              <span style={{ color: T.green, fontSize: "0.74rem", fontWeight: 600, letterSpacing: "0.04em" }}>Interview Completed</span>
            </div>
            <h1 style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "2.2rem", fontWeight: 700, letterSpacing: "0.01em", marginBottom: "0.5rem" }}>Interview Summary</h1>
            <p style={{ color: T.text2, fontSize: "0.84rem" }}>Round 1 AI-Led Screening · TechUnity, Inc.</p>
          </div>

          {/* ── Metadata card ── */}
          <div style={{ background: T.surface, border: `1px solid ${T.borderGold}`, borderRadius: 16, padding: "1.5rem 1.75rem", marginBottom: "1.75rem" }} className="fade-up">
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "1.25rem" }}>
              {[
                { label: "Interview ID",    value: meta.id },
                { label: "Date",            value: dt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) },
                { label: "Time",            value: dt.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }) },
                { label: "Position",        value: meta.jobTitle?.substring(0, 40) },
                { label: "Candidate",       value: meta.candidateName?.substring(0, 40) },
                { label: "Questions Asked", value: `${qaLog.length} / 6` },
              ].map(item => (
                <div key={item.label}>
                  <div style={{ fontSize: "0.67rem", color: T.text3, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 5 }}>{item.label}</div>
                  <div style={{ fontSize: "0.87rem", fontWeight: 500, color: T.text1, lineHeight: 1.4 }}>{item.value}</div>
                </div>
              ))}
            </div>
          </div>

          {/* ── Q&A section ── */}
          <div style={{ marginBottom: "2rem" }} className="fade-up">
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: "1.25rem" }}>
              <div style={{ width: 4, height: 22, background: T.gold, borderRadius: 2 }}/>
              <h2 style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "1.35rem", fontWeight: 600, color: T.text1 }}>Questions & Responses</h2>
              <span style={{ background: T.goldMuted, color: T.gold, border: `1px solid ${T.borderGold}`, fontSize: "0.72rem", fontWeight: 600, padding: "2px 10px", borderRadius: 20 }}>{qaLog.length} pairs</span>
            </div>

            {qaLog.length === 0 ? (
              <div style={{ textAlign: "center", color: T.text2, padding: "2.5rem", background: T.surface, borderRadius: 14, border: `1px solid ${T.border}` }}>No Q&A pairs recorded.</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                {qaLog.map((qa) => (
                  <div key={qa.number} className="qa-card" style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: 14, overflow: "hidden" }}>
                    <div style={{ background: T.goldMuted2, borderBottom: `1px solid ${T.borderGold}`, padding: "0.85rem 1.3rem", display: "flex", gap: 12, alignItems: "flex-start" }}>
                      <div style={{ width: 24, height: 24, borderRadius: "50%", background: T.gold, color: T.bg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.68rem", fontWeight: 700, flexShrink: 0, marginTop: 1 }}>
                        Q{qa.number}
                      </div>
                      <p style={{ margin: 0, fontSize: "0.86rem", lineHeight: 1.7, color: T.text1, fontWeight: 500 }}>{qa.question}</p>
                    </div>
                    <div style={{ padding: "0.85rem 1.3rem", display: "flex", gap: 12, alignItems: "flex-start" }}>
                      <div style={{ width: 24, height: 24, borderRadius: "50%", background: T.elevated, border: `1px solid ${T.border}`, color: T.text2, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.62rem", fontWeight: 700, flexShrink: 0, marginTop: 1 }}>A</div>
                      <p style={{ margin: 0, fontSize: "0.85rem", lineHeight: 1.75, color: T.text2, whiteSpace: "pre-wrap" }}>{qa.answer}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ── Full transcript accordion ── */}
          <details style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: 14, marginBottom: "2rem", overflow: "hidden" }} className="fade-up">
            <summary style={{ padding: "1rem 1.3rem", cursor: "pointer", fontSize: "0.84rem", fontWeight: 500, color: T.text2, display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ color: T.gold, fontSize: "0.72rem" }}>▶</span>
              Full Conversation Transcript
              <span style={{ marginLeft: "auto", fontSize: "0.72rem", color: T.text3 }}>{displayMsgs.length} messages</span>
            </summary>
            <div style={{ borderTop: `1px solid ${T.border}`, padding: "1.25rem 1.3rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
              {displayMsgs.map((msg) => (
                <div key={msg.id} style={{ display: "flex", gap: 12 }}>
                  <span style={{ fontSize: "0.7rem", fontWeight: 700, color: msg.role === "assistant" ? T.gold : T.text2, flexShrink: 0, paddingTop: 2, width: 30, textAlign: "right" }}>{msg.role === "assistant" ? "AI" : "You"}</span>
                  <p style={{ margin: 0, fontSize: "0.82rem", lineHeight: 1.75, color: T.text2, whiteSpace: "pre-wrap" }}>{msg.content}</p>
                </div>
              ))}
            </div>
          </details>

          {/* ── Actions ── */}
          <div style={{ display: "flex", gap: "1rem", justifyContent: "center", flexWrap: "wrap" }} className="fade-up">
            <button onClick={downloadTranscript} style={{ background: T.gold, color: T.bg, border: "none", borderRadius: 11, padding: "0.85rem 2.25rem", fontWeight: 600, fontSize: "0.88rem", cursor: "pointer", fontFamily: "inherit", display: "flex", alignItems: "center", gap: 9, transition: "opacity 0.2s" }}
              onMouseOver={e => e.currentTarget.style.opacity = "0.88"} onMouseOut={e => e.currentTarget.style.opacity = "1"}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
              Download Transcript (.txt)
            </button>
            <button onClick={reset} style={{ background: "transparent", color: T.text2, border: `1px solid ${T.border}`, borderRadius: 11, padding: "0.85rem 2.25rem", fontWeight: 500, fontSize: "0.88rem", cursor: "pointer", fontFamily: "inherit", transition: "border-color 0.2s" }}
              onMouseOver={e => e.currentTarget.style.borderColor = T.borderGold} onMouseOut={e => e.currentTarget.style.borderColor = T.border}>
              ← New Interview
            </button>
          </div>

          <p style={{ textAlign: "center", color: T.text3, fontSize: "0.71rem", marginTop: "2rem" }}>
            AI Assistant Job Interviewer · TechUnity, Inc. · POC v1.0 · Powered by Google Gemini (Claude in POC)
          </p>
        </div>
      </div>
    );
  }

  return null;
}
