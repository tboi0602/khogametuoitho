import * as T from "three";
import { DITCH_END } from "../../../../../logic/solo/maps/orchard";

// Two narrow grids keep the animated surface off the dry ground. The stock
// Lambert lighting still receives shadows from trees, boats and the bridges.
export function canalWater() {
  const clock = { value: 0 };
  const material = new T.MeshLambertMaterial({ color: 0xffffff });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.riverTime = clock;
    shader.vertexShader =
      "uniform float riverTime; varying vec3 river;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      vec2 p=(modelMatrix*vec4(position,1.)).xz;
      float wave=0.028*sin(dot(p,vec2(1.3,3.8))+riverTime*1.65)
                +0.016*sin(dot(p,vec2(-2.2,6.1))-riverTime*1.15)
                +0.013*sin(dot(p,vec2(2.8,1.2))+riverTime*2.2);
      transformed.y+=wave;
      river=vec3(p,wave);
    `,
      );
    shader.fragmentShader =
      "uniform float riverTime; varying vec3 river;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
      #include <color_fragment>
      vec2 p=river.xy;
      float t=riverTime;
      float bank=p.y<16. ? min(2.-abs(p.y-10.), ${DITCH_END.toFixed(1)}-abs(p.x)) : p.y-20.;
      float a=sin(p.x*2.5+sin(p.y*3.+t)+t*0.9);
      float b=sin(p.y*7.-t*1.7+1.3*a);
      float c=sin(p.y*14.+p.x*1.9+1.8*b+t*2.1);
      float ripple=a*.32+b*.36+c*.32;
      float face=pow(1.-abs(normalize(vViewPosition).y),3.);
      float shallows=1.-smoothstep(.02,1.45,bank+.1*ripple);
      vec3 deep=vec3(.018,.27,.36);
      vec3 water=mix(deep,vec3(.055,.60,.50),.26+shallows*.55+.13*ripple+river.z*2.);
      water+=vec3(.24,.31,.36)*(.22+.24*face)*smoothstep(.15,.65,ripple);
      float foam=1.-smoothstep(.02,.085,abs(bank-.15-.09*a-.08*b));
      float sparkle=smoothstep(.73,.94,ripple)*.32+smoothstep(.86,.98,c)*smoothstep(.77,.96,a)*.26;
      diffuseColor.rgb=mix(water,vec3(.76,1.,.93),clamp(foam*.62+sparkle,0.,1.));
    `,
      );
  };
  material.customProgramCacheKey = () => "orchard-water";
  const group = new T.Group();
  function surface(width: number, depth: number, z: number, nx: number, nz: number) {
    const geometry = new T.PlaneGeometry(width, depth, nx, nz).rotateX(-Math.PI / 2);
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(0, -0.43, z);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  surface(DITCH_END * 2 + 0.2, 4.2, 10, 112, 18);
  surface(126, 47, 43.45, 136, 68);
  return {
    group,
    update(t: number) {
      clock.value = t;
    },
  };
}
