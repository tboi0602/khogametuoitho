import * as T from "three";

export type Emit = {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  life: number; size: number; color: T.ColorRepresentation;
  /** m/s² pulling down (negative floats up). */
  gravity?: number;
  /** Size multiplier reached at the end of life. */
  grow?: number;
};

/**
 * A fixed pool of soft round sprites sized in metres, fading out over their life.
 * One draw call for every puff and confetti piece in the scene.
 */
export function particlePool(capacity: number) {
  const position = new Float32Array(capacity * 3);
  const color = new Float32Array(capacity * 3);
  const alpha = new Float32Array(capacity);
  const size = new Float32Array(capacity);
  const state = Array.from({ length: capacity }, () => ({ vx: 0, vy: 0, vz: 0, age: 0, life: 0, size: 0, gravity: 0, grow: 1 }));
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(position, 3));
  geometry.setAttribute("color", new T.BufferAttribute(color, 3));
  geometry.setAttribute("alpha", new T.BufferAttribute(alpha, 1));
  geometry.setAttribute("size", new T.BufferAttribute(size, 1));
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { scale: { value: 600 } },
    vertexShader: `attribute float alpha; attribute float size; attribute vec3 color; uniform float scale;
      varying float vAlpha; varying vec3 vColor;
      void main(){ vAlpha = alpha; vColor = color; vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * scale / max(0.1, -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vAlpha; varying vec3 vColor;
      void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard;
        gl_FragColor = vec4(vColor, vAlpha * smoothstep(0.5, 0.2, d));
        #include <colorspace_fragment>
      }`,
  });
  const points = new T.Points(geometry, material);
  points.frustumCulled = false;
  const tint = new T.Color();
  let next = 0;

  return {
    points,
    /** Pixels per metre at distance 1: drawing-buffer height / (2 tan(fov / 2)). */
    setScale(value: number) { material.uniforms.scale.value = value; },
    emit(e: Emit) {
      const i = next;
      next = (next + 1) % capacity;
      position.set([e.x, e.y, e.z], i * 3);
      tint.set(e.color).toArray(color, i * 3);
      Object.assign(state[i], { vx: e.vx, vy: e.vy, vz: e.vz, age: 0, life: e.life, size: e.size, gravity: e.gravity ?? 0, grow: e.grow ?? 1 });
    },
    update(dt: number) {
      for (let i = 0; i < capacity; i++) {
        const s = state[i];
        if (s.age >= s.life) { alpha[i] = 0; continue; }
        s.age += dt;
        s.vy -= s.gravity * dt;
        const drag = Math.exp(-2.2 * dt);
        s.vx *= drag; s.vz *= drag;
        position[i * 3] += s.vx * dt;
        position[i * 3 + 1] += s.vy * dt;
        position[i * 3 + 2] += s.vz * dt;
        const t = Math.min(1, s.age / s.life);
        alpha[i] = (1 - t) * (1 - t);
        size[i] = s.size * (1 + (s.grow - 1) * t);
      }
      for (const name of ["position", "color", "alpha", "size"]) geometry.attributes[name].needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
