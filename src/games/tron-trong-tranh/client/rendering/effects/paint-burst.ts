import * as T from "three";

// Sample the center of the view only on a new shot. Impacts are cosmetic.
export function paintBurst() {
  const spray = new T.InstancedMesh(
    new T.SphereGeometry(1, 8, 6),
    new T.MeshBasicMaterial({ color: 0xffffff }),
    16,
  );
  const ray = new T.Raycaster();
  const transform = new T.Object3D(),
    point = new T.Vector3(),
    normal = new T.Vector3();
  let start = -Infinity,
    last = 0;
  spray.visible = false;
  spray.frustumCulled = false;
  function tint(colors: number[]) {
    for (let i = 0; i < spray.count; i++)
      spray.setColorAt(i, new T.Color(colors[i % colors.length]));
    spray.instanceColor!.needsUpdate = true;
  }
  tint([0x26ffce]);
  function impact(
    hit: { point: T.Vector3; normal: T.Vector3; colors: number[] },
    trigger: number,
  ) {
    point.copy(hit.point);
    normal.copy(hit.normal);
    tint(hit.colors);
    last = trigger;
    start = performance.now();
  }
  function update(
    camera: T.Camera,
    room: T.Group,
    trigger: number,
    now: number,
  ) {
    if (trigger > last) {
      last = trigger;
      tint([0x26ffce]);
      camera.updateMatrixWorld();
      ray.setFromCamera(new T.Vector2(), camera);
      const hit = ray.intersectObjects(room.children, false)[0];
      if (hit?.face) {
        point.copy(hit.point);
        normal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
        start = now;
      }
    }
    const t = (now - start) / 490;
    spray.visible = t < 1;
    if (!spray.visible) return;
    const axis =
      Math.abs(normal.y) > 0.9
        ? new T.Vector3(1, 0, 0)
        : new T.Vector3(0, 1, 0);
    const along = axis.cross(normal).normalize(),
      across = normal.clone().cross(along);
    for (let i = 0; i < spray.count; i++) {
      const a = i * 2.4,
        r = (0.1 + (0.22 * (i % 5)) / 4) * Math.sqrt(t);
      transform.position
        .copy(point)
        .addScaledVector(normal, 0.013 + Math.sin(Math.PI * t) * 0.14)
        .addScaledVector(along, Math.cos(a) * r)
        .addScaledVector(across, Math.sin(a) * r);
      transform.position.y -= 0.15 * t * t;
      transform.scale.setScalar((1 - t) * (0.016 + 0.006 * (i % 4)));
      transform.updateMatrix();
      spray.setMatrixAt(i, transform.matrix);
    }
    spray.instanceMatrix.needsUpdate = true;
  }
  return { spray, update, impact };
}
