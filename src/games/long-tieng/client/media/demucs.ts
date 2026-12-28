// Voice separation for the background music, run in the host's browser.
//
// Not wired yet: running HTDemucs in the browser needs an ONNX runtime package and a model file
// (about 170 MB), and neither is installed. Until then `separatorReady` is false and the upload
// card does not offer the step.

export type StereoPcm = { left: Float32Array; right: Float32Array };

/** Sample rate the model works at. */
export const DEMUCS_RATE = 44100;

export const separatorReady = false;

/** Everything in the clip's sound except the voices, at `DEMUCS_RATE`. */
export const backgroundOf: (input: StereoPcm, onProgress: (part: number) => void, signal?: AbortSignal) => Promise<StereoPcm> =
  async () => { throw new Error("Tách nhạc nền chưa được cài trên web."); };
