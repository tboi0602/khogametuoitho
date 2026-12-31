import { BufferGeometry, Float32BufferAttribute, Sphere, TetrahedronGeometry, Vector3, type Material } from "three";

// One stream uses a single instanced shape. Phase stays constant over each droplet.
export function waterStream() {
  // 4-tri droplet x 96 particles (10x lighter than 20-tri x 198 across 24 lawn sprinklers!)
  const drop = new TetrahedronGeometry(0.014, 0);
  const vertices: number[] = [],
    phases: number[] = [];
  const pos = drop.attributes.position;
  for (let i = 0; i < 96; i++) {
    for (let j = 0; j < pos.count; j++) {
      vertices.push(pos.getX(j), pos.getY(j), pos.getZ(j));
      phases.push(i / 96);
    }
  }
  drop.dispose();
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("flight", new Float32BufferAttribute(phases, 1));
  geometry.boundingSphere = new Sphere(new Vector3(), 5.9);
  return geometry;
}

// Displace in world space to keep neighbouring leaves in the same gust.
const motion = {
  // All arms rotate about the instance origin. Water keeps the heading at its release time.
  rotor: `
    float angle = phase;
    transformed.xz = mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*transformed.xz;
  `,
  fan: `
    float angle = 5.2*t+dot(anchor.xz,vec2(.3,.8));
    transformed.xz = mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*transformed.xz;
  `,
  spray: `
    float f = fract(flight + t*1.13 + anchor.x*.09);
    float breakup = smoothstep(.13,.76,f);
    float scatter = sin(475.*flight);
    float angle = phase - 1.68*f/1.13 + scatter*.084*breakup;
    // Scale the throw to the plot while keeping the water attached to the fixed nozzle.
    float r = .292 / length(instanceMatrix[0].xyz) + (4.73+.49*sin(171.*flight)*breakup)*f;
    // Near the nozzle successive sections overlap. The jet stretches and separates as it falls.
    float streak = position.x*(2.75-1.52*breakup);
    vec2 dir = vec2(cos(angle),sin(angle));
    float vertical = 2.58 - 7.7*f;
    transformed.xz = dir*(r+streak)+vec2(-dir.y,dir.x)*position.z;
    transformed.y += .116 + f*(2.58 - 3.85*f) + .18*sin(369.*flight)*breakup + streak*vertical/4.73;
  `,
  blade: `
    float tip = position.x * position.x;
    transformed.y += tip * (.057*gust + .024*sin(phase*2.8 + 8.*position.x));
    transformed.z += tip * .105 * sin(phase*.78 + position.x);
  `,
  grass: `
    transformed.x += .33 * gust * position.y * position.y;
    transformed.z += .09 * sin(phase*1.26) * position.y;
  `,
  canopy: `
    float amplitude = smoothstep(.06, 1., anchor.y)*.013 + smoothstep(1., 8., anchor.y)*.102;
    vec3 offset = vec3(gust, .22*sin(phase*2.4), .51*sin(phase*.82)) * amplitude;
    transformed += inverse(mat3(instanceMatrix)) * offset;
  `,
  flag: `
    float u = position.x;
    transformed.z += u * (.12*sin(7.*u-4.7*t+phase) + .055*sin(15.*u-8.1*t) + .08*gust);
    transformed.y += u * (.046*sin(5.*u-3.7*t+phase)+.017*sin(12.*u-6.1*t));
    transformed.x -= u * .036*(1. + cos(5.*u-3.*t));
  `,
  fall: `
    float f = fract(.084*t + anchor.x*.475 + anchor.z*.692);
    float fall = min(1., f * 1.08);
    float flutter = 1. - smoothstep(.92,1.,fall);
    vec3 offset = vec3(.67*sin(1.75*t + phase)*flutter+fall, -fall*(anchor.y-.024), .57*sin(phase*1.3)*flutter);
    transformed.y += 4.2 * position.x * sin(phase*2.) * flutter;
    transformed += inverse(mat3(instanceMatrix)) * offset;
  `,
};

export class SchoolWind {
  private time = { value: 0 };
  private bound = new WeakSet<Material>();
  update() {
    this.time.value = performance.now() * 0.001;
  }
  bind(material: Material, kind: keyof typeof motion) {
    if (this.bound.has(material)) return;
    this.bound.add(material);
    const compile = material.onBeforeCompile.bind(material);
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + "-school-" + kind;
    material.onBeforeCompile = (shader, gl) => {
      compile(shader, gl);
      shader.uniforms.schoolTime = this.time;
      const attributes = kind === "spray" ? "attribute float flight;\n" : "";
      shader.vertexShader =
        attributes +
        "uniform float schoolTime;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
        vec3 anchor = instanceMatrix[3].xyz;
        float t = schoolTime;
        float phase = t*1.68 + dot(anchor.xz, vec2(.22,.12));
        float gust = sin(phase) + .28*sin(phase*2.34 + anchor.y);
        ${motion[kind]}`,
        );
    };
  }
}
