import type { Fitting } from "../../../../logic/solo/maps/school/fittings";
import type { CampusMesh } from "./campus-mesh";

const colors = ["#286033", "#49813a", "#94b952", "#bdcd6c", "#517f35"];
export function readingGarden(m: CampusMesh, p: Fitting, r: () => number) {
  switch (p.kind) {
    case "readingTable": {
      const cover = m.surface("reading-cover", 320, 448, (c) => {
        c.fillStyle = "#71bfba";
        c.fillRect(0, 0, 320, 448);
        c.fillStyle = "#e8f9c6";
        c.beginPath();
        c.arc(160, 242, 113, 0, 7);
        c.fill();
        c.fillStyle = "#ec7452";
        c.font = "bold 54px serif";
        c.textAlign = "center";
        c.fillText("TUỔI THƠ", 160, 80, 304);
        c.fillStyle = "#28795b";
        c.beginPath();
        c.moveTo(23, 448);
        c.lineTo(131, 208);
        c.lineTo(222, 394);
        c.lineTo(269, 300);
        c.lineTo(320, 448);
        c.fill();
      });
      for (let i = 0; i < 3; i++) {
        const x = 0.594 + i * 0.019,
          angle = 0.35 - i * 0.14;
        m.box(
          ["#22465d", "#ce4538", "#559391"][i],
          x,
          p.h + 0.014 + i * 0.027,
          0.164,
          0.194,
          0.028,
          0.272,
          0,
          0,
          angle,
        );
        m.box("#fff3db", x, p.h + 0.015 + i * 0.027, 0.164, 0.1945, 0.019, 0.273, 0, 0, angle);
      }
      m.face(cover, 0.632, p.h + 0.085, 0.164, 0.194, 0.272, 0.07, -Math.PI / 2);
      const page = m.surface("opened-book", 384, 512, (c) => {
        c.fillStyle = "#fff4de";
        c.fillRect(0, 0, 384, 512);
        c.fillStyle = "#303041";
        for (let j = 0; j < 22; j++) c.fillRect(25, 45 + j * 19, j % 6 ? 328 : 221, 5);
        c.fillStyle = "#699e70";
        c.fillRect(24, 210, 188, 142);
        c.fillStyle = "#f5af5b";
        c.beginPath();
        c.arc(103, 286, 50, 0, 7);
        c.fill();
      });
      for (const s of [-1, 1]) {
        m.box("#a94834", -0.274, p.h + 0.018, 0.101 * s, 0.285, 0.029, 0.208);
        m.face(page, -0.274, p.h + 0.037, 0.103 * s, 0.199, 0.274, Math.PI / 2, -Math.PI / 2);
      }
      break;
    }
    case "readingBench": {
      const stone = m.weathered("slate");
      m.contact(0, 0, 0, p.w * 1.45, 0.98);
      m.box(stone, 0, 0.46, 0, p.w, 0.092, 0.51);
      m.box(stone, 0, 0.702, -0.229, p.w, 0.379, 0.084, -0.104);
      for (const s of [-1, 1]) {
        m.box(stone, s * 0.8, 0.208, 0, 0.126, 0.414, 0.42);
        m.box(stone, s * 0.8, 0.046, 0, 0.253, 0.092, 0.49);
      }
      const inscription = m.surface("reading-bench", 1024, 150, (c) => {
        c.fillStyle = "#ffe9aa";
        c.font = "bold 55px serif";
        c.textAlign = "center";
        c.fillText("THƯ VIỆN XANH", 512, 68);
        c.font = "bold 38px serif";
        c.fillText("THCS NGUYỄN THÁI BÌNH", 512, 121);
      });
      inscription.alphaTest = 0.4;
      m.face(inscription, 0, 0.702, -0.178, 1.77, 0.268, 0, -0.104);
      break;
    }
    case "pot": {
      const large = p.h > 1.4,
        color = large ? "#ac5234" : "#ede4c9",
        radius = p.w / 2;
      m.tapered(color, 0, 0.01, 0, radius, 0.386);
      m.rod(color, [0, 0.335, 0], [0, 0.41, 0], radius + 0.029);
      m.rod("#634a30", [0, 0.405, 0], [0, 0.417, 0], radius - 0.016);
      for (let j = 0; j < 11; j++) {
        const a = j * 2.4,
          w = r() * radius * 1.26;
        const h = (p.h - 0.51) * (1 - w * 0.79) + 0.08 * r();
        const x = Math.cos(a) * w,
          z = Math.sin(a) * w;
        m.rod("#457036", [0, 0.4, 0], [x, h + 0.39, z], 0.014);
        for (let i = 0; i < 4; i++) {
          const t = 0.2 + i * 0.22;
          m.petal(
            colors[(i + j) % (large ? 2 : 5)],
            x * t,
            0.4 + h * t,
            z * t,
            large ? 0.26 : 0.2,
            0.125,
            0.39 + r() * 0.59,
            a + i * 3,
          );
        }
        if (large) m.foliage("#407334", x, 0.29 + h, z, 0.23, 0.23, 0.27, true);
        else m.foliage(colors[j % 3], x, 0.282 + h, z, 0.17, 0.18, 0.17, true);
      }
      break;
    }
    case "foliageBed":
      m.box("#674c31", 0, 0.012, 0, p.w, 0.025, p.d);
      for (let i = 0; i < p.w * 4; i++) {
        const u = (r() - 0.5) * (p.w - 0.24);
        m.foliage(colors[i % 4], u, 0.247 + r() * 0.31, (r() - 0.5) * 0.376, 0.28, 0.29, 0.24, true);
      }
      for (let i = 0; i < p.w * 7; i++) {
        const x = (r() - 0.5) * (p.w - 0.33),
          z = (r() - 0.5) * 0.56;
        const h = 0.53 + 0.51 * r(),
          g = Math.abs(x) < p.w * 0.27 ? 2 : 0;
        m.rod("#608335", [x, 0.017, z], [x, h, z], 0.013);
        for (let j = 0; j < 4; j++)
          m.petal(colors[g + (j % 3)], x, h * (0.24 + j * 0.21), z, 0.31, 0.19, 0.27 + r() * 0.86, i + j * 2.399);
      }
      break;
    case "palm": {
      const bark = m.weathered("bark"),
        h = p.h - 0.95;
      const bendA = r() * Math.PI * 2;
      const bend = 0.16 + r() * 0.26;
      const bx = Math.cos(bendA) * bend,
        bz = Math.sin(bendA) * bend;
      const ptTrunk = (t: number): [number, number, number] => [bx * t * t, h * t, bz * t * t];
      for (let seg = 0; seg < 4; seg++) {
        const t0 = seg / 4,
          t1 = (seg + 1) / 4;
        m.limb(bark, ptTrunk(t0), ptTrunk(t1), 0.185 - t0 * 0.045, "#a99c8a");
      }
      for (let i = 0; i < 12; i++) {
        const t = (i + 0.2) / 12;
        const p0 = ptTrunk(t);
        const p1 = ptTrunk(Math.min(1, t + 0.018));
        m.rod(i % 2 ? "#7f705d" : "#90816c", p0, p1, 0.182 - t * 0.044);
      }
      const crown = ptTrunk(1);
      for (let j = 0; j < 8; j++) {
        const a = j * 2.4 + bendA * 0.5,
          dx = Math.cos(a),
          dz = Math.sin(a),
          l = 1.67 + 0.67 * r(),
          drop = 1.35 + 0.96 * r();
        const pt = (t: number): [number, number, number] => [
          crown[0] + t * l * dx,
          crown[1] + 2.74 * t - drop * 1.86 * t * t,
          crown[2] + t * l * dz,
        ];
        for (let k = 1; k <= 8; k++) {
          const t = k / 8,
            b = pt(t);
          m.rod("#647535", pt((k - 1) / 8), b, 0.029 - t * 0.021);
          for (const s of [-1, 1])
            m.petal(
              colors[(k + j) % 3],
              ...b,
              0.56 * Math.sin(t * 2.78) + 0.08,
              0.15,
              -0.24 - t * 0.89,
              -a + s * 0.858,
            );
        }
      }
      m.contact(0, 0, 0, 1.4, 1.34);
      break;
    }
    default:
      return false;
  }
  return true;
}
