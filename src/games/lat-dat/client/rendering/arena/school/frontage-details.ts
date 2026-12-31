import { facade, type Room } from "../../../../logic/solo/maps/school/plan";
import type { CampusMesh } from "./campus-mesh";

function mailbox(m: CampusMesh, x: number) {
  const face = m.surface("suggestions", 480, 496, (c) => {
    c.fillStyle = "#ffe678";
    c.fillRect(0, 0, 480, 496);
    c.font = "bold 29px Arial";
    c.fillStyle = "#263987";
    c.textAlign = "center";
    c.fillText("TRƯỜNG THCS NGUYỄN THÁI BÌNH", 240, 55, 444);
    c.lineWidth = 15;
    c.strokeStyle = "#d92848";
    c.beginPath();
    c.moveTo(227, 211);
    c.bezierCurveTo(24, 143, 169, 27, 239, 112);
    c.bezierCurveTo(344, 39, 422, 159, 163, 274);
    c.stroke();
    for (const i of [-1, 0, 1]) {
      const px = 240 + i * 92,
        y = i ? 303 : 289;
      c.fillStyle = "#422a2b";
      c.beginPath();
      c.arc(px, y, 53, 0, 7);
      c.fill();
      c.fillStyle = "#f9bd84";
      c.beginPath();
      c.arc(px, y + 12, 43, 0, 7);
      c.fill();
      for (const s of [-1, 1]) {
        c.fillStyle = "#311928";
        c.beginPath();
        c.arc(px + s * 16, y + 6, 5, 0, 7);
        c.fill();
      }
      c.strokeStyle = "#c04241";
      c.lineWidth = 5;
      c.beginPath();
      c.arc(px, y + 12, 18, 0.25, 2.85);
      c.stroke();
    }
    c.fillStyle = "#fff8df";
    c.fillRect(8, 338, 464, 121);
    c.strokeStyle = "#d93546";
    c.lineWidth = 6;
    c.strokeRect(8, 338, 464, 121);
    c.fillStyle = "#c92336";
    c.font = "italic bold 58px 'Times New Roman'";
    c.fillText("Điều Em Muốn Nói", 240, 419, 429);
    for (let i = 0; i < 29; i++) {
      c.fillStyle = i % 3 ? "#79a73c" : "#52934f";
      c.beginPath();
      c.arc(i * 18, 495, 16 + (i % 3) * 5, 0, 7);
      c.fill();
    }
  });
  const z = facade + 0.237;
  m.box("#574637", x, 1.435, z, 0.541, 0.566, 0.291);
  m.face(face, x, 1.435, z + 0.149, 0.515, 0.54);
  m.box("#423937", x, 1.524, z + 0.157, 0.278, 0.026, 0.012);
  m.box("#e5cb82", x, 1.544, z + 0.162, 0.294, 0.009, 0.028);
  m.box("#e2bf67", x, 1.73, z, 0.491, 0.056, 0.286);
  for (const s of [-1, 1]) {
    m.box("#d1b667", x + s * 0.068, 1.77, z, 0.19, 0.046, 0.278, 0, -s * 0.228);
    m.box("#514a38", x + s * 0.18, 1.751, z, 0.381, 0.022, 0.366, 0, -s * 0.348);
    m.box("#c0a168", x + s * 0.18, 1.763, z, 0.373, 0.01, 0.36, 0, -s * 0.348);
  }
  m.box("#c6a460", x + 0.273, 1.372, z + 0.03, 0.019, 0.058, 0.048);
}
export function frontageDetails(m: CampusMesh, room: Room, x: number) {
  const special = ["council", "union", "equipment"].includes(room.purpose);
  const offset = room.purpose === "council" ? -0.255 : room.purpose === "equipment" ? 0.243 : 0;
  m.sign(
    room.name.toUpperCase(),
    x + offset,
    special ? 3.158 : 2.94,
    facade + 0.111,
    special ? 1.3 : 1.55,
    special ? 0.292 : 0.37,
  );
  if (!special) return;
  const z = facade + 0.137;
  m.box("#fff1d2", x, 2.761, z, 1.656, 0.282, 0.06);
  for (let j = -4; j <= 4; j++) {
    const u = x + j * 0.171;
    m.rod("#54453a", [u, 2.761, z + 0.029], [u, 2.761, z + 0.036], 0.066);
    m.ring("#d1b787", u, 2.761, z + 0.038, 0.072, [0, 0, 1]);
  }
  if (room.purpose !== "union") return;
  mailbox(m, -2.37);
  m.sign("NỘI QUY", 1.157, 1.713, z, 0.448, 0.294, "#aa2b1e", "#ffe3b0");
  m.rod("#c83923", [-1.439, 0.022, 2.573], [-1.439, 0.527, 2.573], 0.099);
  m.rod("#ece1bc", [-1.439, 0.21, 2.573], [-1.439, 0.356, 2.573], 0.101);
  m.rod("#2e3333", [-1.439, 0.527, 2.573], [-1.439, 0.605, 2.573], 0.032);
  m.rod("#2e3333", [-1.534, 0.601, 2.573], [-1.363, 0.601, 2.573], 0.015);
  m.rod("#313336", [-1.54, 0.583, 2.573], [-1.56, 0.285, 2.573], 0.016);
}
