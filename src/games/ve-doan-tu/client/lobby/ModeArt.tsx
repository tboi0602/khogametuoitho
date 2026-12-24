import type { GameMode } from "../../logic/types";

const ink = { fill: "none", stroke: "#17233b", strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const sheet = { fill: "#fff", stroke: "#17233b", strokeWidth: 2.5, strokeLinejoin: "round" } as const;

function Cat({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-15 12V-9l8 6H7l8-6v21q-15 11-30 0Z" fill="#f59a3c" stroke="#17233b" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M-6 5v1M6 5v1M-3 11q3 3 6 0" {...ink} strokeWidth="2.5" />
    </g>
  );
}

function Classic() {
  return (
    <>
      <rect x="22" y="16" width="88" height="66" rx="3" {...sheet} />
      <Cat x={62} y={50} />
      <path d="M116 8h42q8 0 8 8v20q0 8-8 8h-24l-12 11 2-11h-8q-8 0-8-8V16q0-8 8-8Z" fill="#ffc62e" stroke="#17233b" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M130 21q0-7 7-7t7 6q0 4-7 7v3M137 37v.5" {...ink} />
    </>
  );
}

function Relay() {
  return (
    <>
      <g transform="rotate(-5 34 50)"><rect x="10" y="26" width="48" height="46" rx="3" {...sheet} /><path d="M20 42h28M20 54h18" {...ink} /></g>
      <rect x="68" y="22" width="52" height="50" rx="3" {...sheet} /><Cat x={94} y={47} />
      <g transform="rotate(5 154 50)"><rect x="130" y="26" width="48" height="46" rx="3" {...sheet} />
        <path d="M144 47q0-9 10-9t10 8q0 6-9 9v3M155 65v.5" {...ink} stroke="#d63a32" /></g>
      <path d="M48 14q12-9 24 0M116 14q12-9 24 0M67 7l5 7-8 2M135 7l5 7-8 2" {...ink} stroke="#2468c4" strokeWidth="2.5" />
    </>
  );
}

function Stitch() {
  return (
    <>
      <path d="M52 4h84v26H52z" {...sheet} /><path d="M46 34h84v26H46z" {...sheet} /><path d="M56 64h84v26H56z" {...sheet} />
      <path d="M84 14h-12v8h14v8M96 30V12l-4-6M84 14l4-8M80 34v26M92 34v26M92 64q26-2 28 8v16M90 64v24M90 78h30" {...ink} stroke="#c97a12" strokeWidth="4" />
      <path d="M78 17v.5" {...ink} />
      <path d="M40 32h104M40 62h104" fill="none" stroke="#d63a32" strokeWidth="2.5" strokeDasharray="6 5" />
    </>
  );
}

export function ModeArt({ mode }: { mode: GameMode }) {
  const Art = mode === "relay" ? Relay : mode === "stitch" ? Stitch : Classic;
  return <svg viewBox="0 0 188 94" aria-hidden="true"><Art /></svg>;
}
