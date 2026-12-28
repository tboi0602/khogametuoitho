// The parts of demucs-web 1.0.2 this game uses; the package ships no types.
declare module "demucs-web" {
  type Stereo = { left: Float32Array; right: Float32Array };
  export const CONSTANTS: { SAMPLE_RATE: number; DEFAULT_MODEL_URL: string };
  export class DemucsProcessor {
    constructor(options: {
      ort: unknown;
      sessionOptions?: Record<string, unknown>;
      onProgress?: (info: { progress: number; currentSegment: number; totalSegments: number }) => void;
      onLog?: (phase: string, message: string) => void;
    });
    loadModel(source: string | ArrayBuffer): Promise<unknown>;
    separate(left: Float32Array, right: Float32Array): Promise<{ drums: Stereo; bass: Stereo; other: Stereo; vocals: Stereo }>;
  }
}
