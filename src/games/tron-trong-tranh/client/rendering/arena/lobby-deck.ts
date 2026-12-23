import * as T from "three";
import { deckRadius as radius, zoneRadius } from "../../../logic/lobby";

function dial() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1536;
  const c = canvas.getContext("2d")!;
  c.translate(768, 768);
  c.scale(768 / radius, 768 / radius);
  const gold = "#e3af63",
    aqua = "#86ffea";
  const circle = (r: number, color: string, width = 0) => {
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    if (width) {
      c.lineWidth = width;
      c.strokeStyle = color;
      c.stroke();
    } else {
      c.fillStyle = color;
      c.fill();
    }
  };
  circle(radius, "#18253d");
  circle(radius - 0.07, gold, 0.05);
  circle(radius - 0.22, aqua, 0.025);
  for (let i = 0; i < 24; i++) {
    c.rotate(Math.PI / 12);
    c.fillStyle = i % 2 ? "#304170" : "#394e7d";
    c.beginPath();
    c.arc(0, 0, 7.18, 0.005, Math.PI / 12 - 0.005);
    c.arc(0, 0, 5.26, Math.PI / 12 - 0.005, 0.005, true);
    c.fill();
    c.fillStyle = ["#ff9279", "#fcd56d", "#5cd8cb", "#aaa3ff"][i % 4];
    c.fillRect(-0.31, 6.92, 0.62, 0.085);
  }
  circle(5.18, gold, 0.036);
  circle(5.1, gold, 0.012);
  circle(4.84, "#37495b");
  for (let i = 0; i < 48; i++) {
    c.rotate(Math.PI / 24);
    c.fillStyle = i % 2 ? "#233654" : "#273e5b";
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, 4.83, 0.002, Math.PI / 24 - 0.002);
    c.fill();
    c.fillStyle = gold;
    c.fillRect(-0.01, 4.9, 0.02, i % 3 ? 0.06 : 0.14);
  }
  for (const r of [2.4, 3.1, 3.8, 4.5]) circle(r, "#517086", 0.014);
  for (let i = 0; i < 12; i++) {
    c.rotate(Math.PI / 6);
    c.fillStyle = gold;
    c.beginPath();
    c.moveTo(-0.06, 3.8);
    c.lineTo(0, 3.64);
    c.lineTo(0.06, 3.8);
    c.lineTo(0, 3.96);
    c.fill();
  }
  circle(zoneRadius + 0.18, "#102339");
  circle(zoneRadius + 0.16, gold, 0.025);
  const glow = c.createRadialGradient(0, 0, 0, 0, 0, zoneRadius);
  glow.addColorStop(0, "#124859");
  glow.addColorStop(0.8, "#08736f");
  glow.addColorStop(1, "#23bea8");
  c.fillStyle = glow;
  c.beginPath();
  c.arc(0, 0, zoneRadius, 0, Math.PI * 2);
  c.fill();
  circle(zoneRadius, aqua, 0.047);
  circle(zoneRadius - 0.09, aqua, 0.014);
  for (let i = 0; i < 8; i++) {
    c.rotate(Math.PI / 4);
    c.beginPath();
    c.moveTo(-0.17, 0.29);
    c.lineTo(0, i % 2 ? 0.77 : 1.14);
    c.lineTo(0.17, 0.29);
    c.fillStyle = i % 2 ? "#22948e" : "#61daca";
    c.fill();
  }
  circle(0.34, "#103b51");
  circle(0.32, gold, 0.025);
  circle(0.15, "#ffdc89");
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
export function lobbyDeck(group: T.Group) {
  const floor = new T.Mesh(
    new T.CircleGeometry(radius, 128),
    new T.MeshBasicMaterial({ map: dial() }),
  );
  floor.rotation.x = -Math.PI / 2;
  group.add(floor);
  const base = new T.Mesh(
    new T.CylinderGeometry(radius, radius - 0.25, 0.32, 96),
    new T.MeshStandardMaterial({ color: 0x88502c }),
  );
  base.position.y = -0.165;
  group.add(base);
  const brass = new T.MeshStandardMaterial({ color: 0xc18645, roughness: 0.5 });
  const light = new T.MeshBasicMaterial({ color: 0xffdc8d });
  const post = new T.CylinderGeometry(0.06, 0.092, 0.46, 8),
    bulb = new T.SphereGeometry(0.105, 12, 8);
  for (let i = 0; i < 20; i++) {
    if (i === 0 || i === 1 || i === 19) continue;
    const a = (i * Math.PI) / 10,
      x = (radius - 0.17) * Math.sin(a),
      z = -(radius - 0.17) * Math.cos(a);
    const stem = new T.Mesh(post, brass),
      lamp = new T.Mesh(bulb, light);
    stem.position.set(x, 0.23, z);
    lamp.position.set(x, 0.5, z);
    group.add(stem, lamp);
  }
  const pulse = new T.Mesh(
    new T.RingGeometry(zoneRadius - 0.035, zoneRadius + 0.035, 96),
    new T.MeshBasicMaterial({
      color: 0xc1fff8,
      transparent: true,
      depthWrite: false,
    }),
  );
  pulse.rotation.x = -Math.PI / 2;
  pulse.position.y = 0.012;
  group.add(pulse);
  return pulse;
}
