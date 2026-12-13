import type { Tier } from "./tiers";
export function detect({
  mobile,
  cores,
  memory,
  gpu,
  pixels,
}: {
  mobile: boolean;
  cores: number;
  memory?: number;
  gpu: string;
  pixels: number;
}): Tier {
  if (
    mobile ||
    cores <= 4 ||
    (memory ?? 8) < 4 ||
    /swiftshader|llvmpipe|intel.*(uhd|hd graphics)/i.test(gpu)
  )
    return "low";
  return cores >= 8 &&
    pixels <= 4200000 &&
    /geforce|radeon rx|apple m[2-9]/i.test(gpu)
    ? "high"
    : "medium";
}
export function device(canvas: HTMLCanvasElement, gl: WebGLRenderingContext) {
  const ext = gl.getExtension("WEBGL_debug_renderer_info");
  return detect({
    mobile: matchMedia("(pointer:coarse)").matches,
    cores: navigator.hardwareConcurrency || 4,
    memory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "",
    pixels: canvas.clientWidth * canvas.clientHeight,
  });
}
