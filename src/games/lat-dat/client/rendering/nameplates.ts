import * as T from "three";

function plate(label: string) {
  const canvas = document.createElement("canvas");
  const c = canvas.getContext("2d")!;
  const font = "700 30px system-ui, sans-serif";
  c.font = font;
  canvas.width = Math.min(420, Math.ceil(c.measureText(label).width) + 36);
  canvas.height = 52;
  c.font = font;
  c.fillStyle = "rgba(77, 67, 99, .78)";
  c.beginPath();
  c.roundRect(2, 2, canvas.width - 4, 48, 24);
  c.fill();
  c.fillStyle = "#fffaf2";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(label, canvas.width / 2, 27);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  const material = new T.SpriteMaterial({ map: texture, depthTest: false, transparent: true });
  const sprite = new T.Sprite(material);
  sprite.scale.set((canvas.width / 52) * 0.32, 0.32, 1);
  sprite.renderOrder = 10;
  return { sprite, dispose: () => (texture.dispose(), material.dispose()) };
}

/** Name labels floating over other players' heads. */
export function nameplates(scene: T.Scene) {
  const plates = new Map<string, ReturnType<typeof plate> & { label: string }>();
  return {
    place(id: string, label: string, x: number, y: number, z: number) {
      let entry = plates.get(id);
      if (!entry || entry.label !== label) {
        if (entry) { scene.remove(entry.sprite); entry.dispose(); }
        entry = { ...plate(label), label };
        plates.set(id, entry);
        scene.add(entry.sprite);
      }
      entry.sprite.position.set(x, y, z);
    },
    keep(ids: Set<string>) {
      for (const [id, entry] of plates) if (!ids.has(id)) { scene.remove(entry.sprite); entry.dispose(); plates.delete(id); }
    },
    dispose() { this.keep(new Set()); },
  };
}
