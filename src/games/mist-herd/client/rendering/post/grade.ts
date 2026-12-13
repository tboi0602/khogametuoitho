import * as T from "three";
// A single fullscreen pass. Tap neighbouring bright pixels at half-rate spacing.
export function grade(gl: T.WebGLRenderer) {
  let buffer: T.WebGLRenderTarget | null = null;
  const size = new T.Vector2(),
    step = new T.Vector2();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const material = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { sourceColor: { value: null }, stride: { value: step } },
    vertexShader:
      "varying vec2 coord; void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: `varying vec2 coord;uniform sampler2D sourceColor;uniform vec2 stride;
 vec3 bright(vec2 d){return max(texture2D(sourceColor,coord+stride*d).rgb-.73,0.);}
 void main(){
 vec3 c=texture2D(sourceColor,coord).rgb;
 c+=.16*(bright(vec2(1,1))+bright(vec2(-1,-1))+bright(vec2(-1,1))+bright(vec2(1,-1)));
 c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.06);
 c*=1.-.33*dot(coord-.5,coord-.5);
 gl_FragColor=vec4(max(c,0.),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  function release() {
    buffer?.dispose();
    buffer = null;
    material.uniforms.sourceColor.value = null;
  }
  return {
    begin(enabled: boolean) {
      if (!enabled) {
        if (buffer) release();
        return;
      }
      gl.getDrawingBufferSize(size);
      if (!buffer)
        buffer = new T.WebGLRenderTarget(size.x, size.y, {
          samples: Math.min(2, gl.capabilities.maxSamples),
        });
      buffer.setSize(size.x, size.y);
      material.uniforms.sourceColor.value = buffer.texture;
      step.set(2 / size.x, 2 / size.y);
      gl.setRenderTarget(buffer);
    },
    finish() {
      if (buffer) {
        gl.setRenderTarget(null);
        gl.render(quad, camera);
      }
    },
    dispose() {
      release();
      quad.geometry.dispose();
      material.dispose();
    },
  };
}
