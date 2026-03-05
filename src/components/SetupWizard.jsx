import { useState } from "react";
import { COLORS, SUBJECT_COLORS } from "../utils/constants.js";
import { getDaysUntil } from "../utils/scheduler.js";
import { parseSyllabusPDF } from "../utils/pdfParser.js";

const inputStyle = {
  background: "#0a0a14", border: `1px solid #1e1e32`, borderRadius: 10,
  color: "#eeeef8", padding: "10px 14px", fontSize: 14, width: "100%",
  outline: "none", fontFamily: "inherit", transition: "border-color 0.2s",
};
const labelStyle = {
  color: "#8888aa", fontSize: 11, fontWeight: 700, letterSpacing: 0.8,
  textTransform: "uppercase", marginBottom: 6, display: "block"
};

function Card({ children, style = {} }) {
  return (
    <div style={{
      background: COLORS.card, border: `1px solid ${COLORS.border}`,
      borderRadius: 18, padding: "1.8rem", ...style
    }}>{children}</div>
  );
}

function StepDots({ step }) {
  return (
    <div style={{ display: "flex", gap: 8, justifyContent: "center", marginBottom: "2.5rem" }}>
      {[1, 2, 3].map(s => (
        <div key={s} style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{
            width: 34, height: 34, borderRadius: "50%", display: "flex",
            alignItems: "center", justifyContent: "center",
            background: step >= s ? COLORS.accent : COLORS.surface,
            border: `2px solid ${step >= s ? COLORS.accent : COLORS.border}`,
            color: step >= s ? "#fff" : COLORS.textMuted,
            fontWeight: 900, fontSize: 13, transition: "all 0.35s",
            boxShadow: step === s ? `0 0 16px ${COLORS.accentGlow}` : "none"
          }}>{step > s ? "✓" : s}</div>
          {s < 3 && (
            <div style={{
              width: 36, height: 2, borderRadius: 1,
              background: step > s ? COLORS.accent : COLORS.border, transition: "background 0.4s"
            }} />
          )}
        </div>
      ))}
    </div>
  );
}

export function SetupWizard({ onSubmit }) {
  const [step, setStep] = useState(1);
  const [examDate, setExamDate] = useState("");
  const [goal, setGoal] = useState("");
  const [dailyTime, setDailyTime] = useState(120);
  const [subjects, setSubjects] = useState([{
    name: "", weak: true, topics: "", color: SUBJECT_COLORS[0]
  }]);
  const [pdfLoading, setPdfLoading] = useState(null); // index

  const addSubject = () => setSubjects(s => [...s, {
    name: "", weak: false, topics: "", color: SUBJECT_COLORS[s.length % SUBJECT_COLORS.length]
  }]);
  const updateSubject = (i, key, val) =>
    setSubjects(s => s.map((sub, idx) => idx === i ? { ...sub, [key]: val } : sub));
  const removeSubject = (i) => setSubjects(s => s.filter((_, idx) => idx !== i));

  const handlePDFUpload = async (i, file) => {
    setPdfLoading(i);
    try {
      const topics = await parseSyllabusPDF(file);
      updateSubject(i, "topics", topics.join(", "));
    } catch {
      alert("Could not parse PDF. Please enter topics manually.");
    }
    setPdfLoading(null);
  };

  const handleSubmit = () => {
    const parsedSubjects = subjects.filter(s => s.name).map(s => ({
      ...s,
      topics: s.topics.split(",").map(t => t.trim()).filter(Boolean)
    }));
    onSubmit({ examDate, goal, dailyTime, subjects: parsedSubjects });
  };

  const canNext1 = examDate && goal;
  const canNext2 = subjects.some(s => s.name && s.topics);

  return (
    <div style={{ maxWidth: 560, margin: "0 auto", animation: "fadeUp 0.5s ease" }}>
      <StepDots step={step} />

      {/* STEP 1 */}
      {step === 1 && (
        <Card>
          <h2 style={{ color: COLORS.text, marginBottom: "1.5rem", fontSize: 22, fontWeight: 900 }}>
            📅 Exam Details
          </h2>
          <div style={{ display: "flex", flexDirection: "column", gap: "1.3rem" }}>
            <div>
              <label style={labelStyle}>Exam Date</label>
              <input type="date" value={examDate} onChange={e => setExamDate(e.target.value)}
                style={inputStyle} min={new Date().toISOString().split("T")[0]} />
              {examDate && (
                <div style={{ color: COLORS.accent, fontSize: 12, marginTop: 6, fontWeight: 700 }}>
                  ⏰ {getDaysUntil(examDate)} days remaining
                </div>
              )}
            </div>
            <div>
              <label style={labelStyle}>Your Goal</label>
              <input type="text" value={goal} onChange={e => setGoal(e.target.value)}
                placeholder="e.g. Score 90%+ in JEE Mains" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>
                Daily Study Time &nbsp;
                <span style={{ color: COLORS.accent, fontWeight: 900 }}>
                  {dailyTime >= 60 ? `${Math.floor(dailyTime/60)}h ${dailyTime%60 ? dailyTime%60+'m' : ''}` : `${dailyTime}m`}
                </span>
              </label>
              <input type="range" min={30} max={480} step={15} value={dailyTime}
                onChange={e => setDailyTime(+e.target.value)}
                style={{ width: "100%", accentColor: COLORS.accent, cursor: "pointer" }} />
              <div style={{ display: "flex", justifyContent: "space-between", color: COLORS.textMuted, fontSize: 11, marginTop: 4 }}>
                <span>30 min</span><span>8 hrs</span>
              </div>
            </div>
            <Btn disabled={!canNext1} onClick={() => setStep(2)}>Continue →</Btn>
          </div>
        </Card>
      )}

      {/* STEP 2 */}
      {step === 2 && (
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
            <h2 style={{ color: COLORS.text, fontSize: 22, fontWeight: 900, margin: 0 }}>📚 Subjects & Topics</h2>
            <button onClick={() => setStep(1)} style={{ background: "none", border: "none", color: COLORS.textMuted, cursor: "pointer", fontSize: 22 }}>←</button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            {subjects.map((sub, i) => (
              <div key={i} style={{
                background: COLORS.surface, border: `1px solid ${sub.color}30`,
                borderRadius: 14, padding: "1.1rem",
                boxShadow: `inset 0 0 20px ${sub.color}08`
              }}>
                <div style={{ display: "flex", gap: 8, marginBottom: "0.8rem", alignItems: "center" }}>
                  {/* Color picker */}
                  <div style={{ position: "relative", flexShrink: 0 }}>
                    <div style={{ width: 14, height: 14, borderRadius: "50%", background: sub.color, cursor: "pointer" }} />
                  </div>
                  <input type="text" value={sub.name} onChange={e => updateSubject(i, "name", e.target.value)}
                    placeholder="Subject name" style={{ ...inputStyle, flex: 1, padding: "8px 12px", fontSize: 13 }} />
                  <button onClick={() => updateSubject(i, "weak", !sub.weak)} style={{
                    background: sub.weak ? COLORS.danger + "22" : "transparent",
                    color: sub.weak ? COLORS.danger : COLORS.textMuted,
                    border: `1px solid ${sub.weak ? COLORS.danger : COLORS.border}`,
                    borderRadius: 8, padding: "6px 10px", cursor: "pointer",
                    fontSize: 11, fontWeight: 700, whiteSpace: "nowrap", transition: "all 0.2s"
                  }}>{sub.weak ? "⚠ Weak" : "Strong"}</button>
                  {subjects.length > 1 && (
                    <button onClick={() => removeSubject(i)} style={{
                      background: "none", border: "none", color: COLORS.danger,
                      cursor: "pointer", fontSize: 18, padding: "0 4px", lineHeight: 1
                    }}>×</button>
                  )}
                </div>

                <div>
                  <label style={{ ...labelStyle, fontSize: 10, marginBottom: 4 }}>
                    Topics (comma separated) &nbsp;
                    <span style={{ color: COLORS.accent, textTransform: "none", letterSpacing: 0 }}>
                      or upload syllabus PDF
                    </span>
                  </label>
                  <input type="text" value={sub.topics}
                    onChange={e => updateSubject(i, "topics", e.target.value)}
                    placeholder="e.g. Calculus, Trigonometry, Algebra" style={{ ...inputStyle, fontSize: 12, marginBottom: 8 }} />

                  <label style={{
                    display: "inline-flex", alignItems: "center", gap: 6,
                    background: COLORS.card, border: `1px dashed ${COLORS.border}`,
                    borderRadius: 8, padding: "6px 12px", cursor: "pointer",
                    color: COLORS.textMuted, fontSize: 11, fontWeight: 600
                  }}>
                    {pdfLoading === i ? "⏳ Parsing PDF..." : "📄 Upload PDF Syllabus"}
                    <input type="file" accept=".pdf" style={{ display: "none" }}
                      onChange={e => e.target.files[0] && handlePDFUpload(i, e.target.files[0])} />
                  </label>
                </div>
              </div>
            ))}

            <button onClick={addSubject} style={{
              background: "transparent", border: `1px dashed ${COLORS.border}`,
              color: COLORS.textMuted, borderRadius: 12, padding: "10px",
              cursor: "pointer", fontSize: 13, fontWeight: 600, transition: "border-color 0.2s"
            }}>＋ Add Another Subject</button>

            <Btn disabled={!canNext2} onClick={() => setStep(3)}>Generate My Schedule →</Btn>
          </div>
        </Card>
      )}

      {/* STEP 3: Confirm */}
      {step === 3 && (
        <Card style={{ textAlign: "center" }}>
          <div style={{ fontSize: 64, marginBottom: "1rem" }}>🚀</div>
          <h2 style={{ color: COLORS.text, fontSize: 24, fontWeight: 900, marginBottom: "0.5rem" }}>
            Ready to crush it!
          </h2>
          <p style={{ color: COLORS.textMuted, lineHeight: 1.7, marginBottom: "1.2rem" }}>
            <strong style={{ color: COLORS.accent }}>{getDaysUntil(examDate)} days</strong> until your exam.<br />
            Your smart schedule is ready to generate.
          </p>

          <div style={{
            background: COLORS.surface, borderRadius: 12, padding: "1.2rem",
            margin: "0 0 1.5rem", textAlign: "left", display: "flex", flexDirection: "column", gap: 8
          }}>
            {[
              ["🎯 Goal", goal, COLORS.accent],
              ["⏱ Daily", `${dailyTime} min/day`, COLORS.accent3],
              ["📚 Subjects", subjects.filter(s => s.name).length, COLORS.accent4],
              ["📖 Topics", subjects.filter(s=>s.name).reduce((a,s)=>a+s.topics.split(",").filter(Boolean).length,0), COLORS.purple],
            ].map(([k, v, c]) => (
              <div key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                <span style={{ color: COLORS.textMuted }}>{k}</span>
                <span style={{ color: c, fontWeight: 800 }}>{v}</span>
              </div>
            ))}
          </div>

          <div style={{ display: "flex", gap: 10 }}>
            <button onClick={() => setStep(2)} style={{
              flex: 1, padding: "12px", background: "transparent",
              border: `1px solid ${COLORS.border}`, color: COLORS.textMuted,
              borderRadius: 12, cursor: "pointer", fontWeight: 700
            }}>← Edit</button>
            <button onClick={handleSubmit} style={{
              flex: 2, padding: "14px",
              background: `linear-gradient(135deg, ${COLORS.accent}, ${COLORS.accent2})`,
              color: "#fff", border: "none", borderRadius: 12, cursor: "pointer",
              fontWeight: 900, fontSize: 15, boxShadow: `0 4px 24px ${COLORS.accentGlow}`
            }}>🎓 Start My Journey!</button>
          </div>
        </Card>
      )}
    </div>
  );
}

function Btn({ children, disabled, onClick }) {
  return (
    <button disabled={disabled} onClick={onClick} style={{
      background: disabled
        ? COLORS.surface
        : `linear-gradient(135deg, ${COLORS.accent}, ${COLORS.accent2})`,
      color: disabled ? COLORS.textMuted : "#fff",
      border: "none", borderRadius: 12, padding: "13px",
      cursor: disabled ? "not-allowed" : "pointer",
      fontWeight: 900, fontSize: 15, width: "100%", marginTop: 8,
      boxShadow: disabled ? "none" : `0 4px 20px ${COLORS.accentGlow}`,
      transition: "all 0.25s"
    }}>{children}</button>
  );
}
