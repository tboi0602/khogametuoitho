"use client";
import { useState } from "react";
export default function WaitingGames() {
  const [score, setScore] = useState(0);
  const [target, setTarget] = useState(4);
  const [mode, setMode] = useState<"target" | "memory">("target");
  const [sequence, setSequence] = useState([0]);
  const [progress, setProgress] = useState(0);
  const [show, setShow] = useState(true);
  return <section aria-label="Trò chơi lúc chờ">
    <h2>Góc giải lao</h2>
    <div>
      <button onClick={() => { setMode("target"); setScore(0); }}>Chạm mục tiêu</button>
      <button onClick={() => { setMode("memory"); setScore(0); setSequence([0]); setProgress(0); setShow(true); }}>Nhớ dãy màu</button>
    </div>
    <p>Điểm {score} · {mode === "target" ? "Chạm ô sáng để ghi điểm." : show ? "Ghi nhớ thứ tự, rồi bấm bắt đầu." : "Bấm lại đúng thứ tự."}</p>
    {mode === "memory" && show && <p>{sequence.map(n => ["Đỏ", "Vàng", "Xanh", "Tím"][n]).join(" → ")} <button onClick={() => setShow(false)}>Bắt đầu</button></p>}
    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, width: "100%" }}>
      {Array.from({length: mode === "target" ? 9 : 4}, (_, i) => <button key={i}
        aria-label={mode === "target" ? "Mục tiêu " + (i + 1) : ["Đỏ", "Vàng", "Xanh", "Tím"][i]}
        style={{height: 60, background: mode === "target" ? i === target ? "#70e3bb" : "#26384a" : ["#ef7676","#f7cb69","#70e3bb","#b390ec"][i]}}
        disabled={mode === "memory" && show}
        onClick={() => {
          if (mode === "target") { if (i === target) { setScore(v => v + 1); setTarget(v => (v + 1 + Math.floor(Math.random() * 8)) % 9); } return; }
          if (i !== sequence[progress]) { setProgress(0); setShow(true); return; }
          if (progress + 1 === sequence.length) { setScore(v => v + 1); setSequence(v => [...v, Math.floor(Math.random()*4)]); setProgress(0); setShow(true); }
          else setProgress(v => v + 1);
        }}>{mode === "target" ? i === target ? "●" : "·" : ["Đỏ","Vàng","Xanh","Tím"][i]}</button>)}
    </div>
  </section>;
}
