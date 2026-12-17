import * as T from "three";
import { arrowLength } from "../characters/hunter/archery";
import { maxMarks, type Mark } from "../../../logic/contacts";

// Keep the cosmetic mesh flush with the low-poly surface. Only the host's
// collision result decides whether a deer was caught.
export function embeddedArrows(
  template: T.Mesh,
  root: T.Group,
  land: T.Object3D,
  walls: T.Mesh,
  panel: T.Mesh,
) {
  const slots = Array.from({ length: maxMarks }, () => {
    const model = template.clone(false);
    model.visible = false;
    root.add(model);
    return { model, id: -1 };
  });
  const ray = new T.Raycaster(),
    forward = new T.Vector3();
  return (marks: readonly Mark[]) => {
    for (const slot of slots) slot.model.visible = false;
    for (const m of marks) {
      const slot =
          slots.find((s) => s.id === m.id) ??
          slots.find(
            (s) => !s.model.visible && !marks.some((mark) => mark.id === s.id),
          )!,
        arrow = slot.model;
      arrow.visible = true;
      if (slot.id === m.id) continue;
      slot.id = m.id;
      arrow.rotation.set(m.pitch, -m.yaw, 0, "YXZ");
      arrow.position.set(m.x, m.y, m.z);
      if (m.surface === "door") {
        panel.add(arrow);
        const rotation = new T.Quaternion().setFromAxisAngle(
          new T.Vector3(0, 1, 0),
          -(Math.PI + (m.open ? -2.94 : 0)),
        );
        arrow.position
          .sub(panel.getWorldPosition(new T.Vector3()))
          .applyQuaternion(rotation);
        arrow.quaternion.premultiply(rotation);
      } else {
        root.add(arrow);
        forward.set(0, 0, -1).applyQuaternion(arrow.quaternion);
        ray.set(arrow.position, forward);
        ray.ray.origin.addScaledVector(forward, -0.8);
        ray.far = 1.6;
        walls.updateWorldMatrix(true, false);
        const hit = ray.intersectObjects([land, walls], true)[0];
        if (hit) arrow.position.copy(hit.point);
      }
      // Seat the blade and collar beneath the surface.
      arrow.translateZ(-0.19 * arrowLength);
    }
  };
}
