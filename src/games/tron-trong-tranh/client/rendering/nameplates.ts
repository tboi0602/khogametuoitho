import * as T from "three";

type Plate = {
  sprite: T.Sprite;
  texture: T.CanvasTexture;
  label: string;
  hunter: boolean;
};

/** World-space labels that keep player identity visible above every avatar. */
export function nameplates(parent: T.Object3D) {
  const plates = new Map<string, Plate>();

  function create(label: string, isHunter: boolean): Plate {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Không tạo được bảng tên người chơi");
    context.font = "600 30px system-ui, sans-serif";
    const width = Math.ceil(context.measureText(label).width) + 34;
    canvas.width = Math.max(96, Math.min(480, width));
    canvas.height = 58;
    context.font = "600 30px system-ui, sans-serif";
    context.fillStyle = isHunter
      ? "rgba(42, 8, 12, .9)"
      : "rgba(7, 25, 34, .88)";
    context.beginPath();
    context.roundRect(2, 2, canvas.width - 4, canvas.height - 4, 16);
    context.fill();
    context.strokeStyle = isHunter
      ? "rgba(255, 86, 86, .92)"
      : "rgba(255, 216, 112, .8)";
    context.lineWidth = 2;
    context.stroke();
    context.fillStyle = isHunter ? "#ff6868" : "#fff7dc";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(label, canvas.width / 2, canvas.height / 2 + 1);
    const texture = new T.CanvasTexture(canvas);
    texture.colorSpace = T.SRGBColorSpace;
    texture.minFilter = T.LinearFilter;
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: texture,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    );
    sprite.renderOrder = 20;
    // Match the canvas aspect so short and long names are never stretched.
    const height = 0.34;
    sprite.scale.set((height * canvas.width) / canvas.height, height, 1);
    parent.add(sprite);
    return { sprite, texture, label, hunter: isHunter };
  }

  function update(
    id: string,
    label: string | undefined,
    x: number,
    y: number,
    z: number,
    visible: boolean,
    isHunter = false,
  ) {
    if (!label) return;
    let plate = plates.get(id);
    if (!plate || plate.label !== label || plate.hunter !== isHunter) {
      if (plate) {
        parent.remove(plate.sprite);
        plate.texture.dispose();
        plate.sprite.material.dispose();
      }
      plate = create(label, isHunter);
      plates.set(id, plate);
    }
    plate.sprite.position.set(x, y, z);
    plate.sprite.visible = visible;
  }

  function hideUnused(active: Set<string>) {
    for (const [id, plate] of plates) {
      if (!active.has(id)) plate.sprite.visible = false;
    }
  }

  function dispose() {
    for (const plate of plates.values()) {
      parent.remove(plate.sprite);
      plate.texture.dispose();
      plate.sprite.material.dispose();
    }
    plates.clear();
  }

  return { update, hideUnused, dispose };
}
