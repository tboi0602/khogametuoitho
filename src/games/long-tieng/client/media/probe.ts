/** Duration and size of a picked file, read by the browser before anything is uploaded. */
export function probeVideo(src: Blob | string) {
  return new Promise<{ duration: number; width: number; height: number }>((resolve, reject) => {
    const video = document.createElement("video");
    const url = typeof src === "string" ? src : URL.createObjectURL(src);
    const done = () => { if (typeof src !== "string") URL.revokeObjectURL(url); video.removeAttribute("src"); video.load(); };
    video.preload = "metadata";
    video.muted = true;
    const finish = () => {
      const out = { duration: video.duration, width: video.videoWidth, height: video.videoHeight };
      done();
      if (!Number.isFinite(out.duration) || !out.width) reject(new Error("Không đọc được video này."));
      else resolve(out);
    };
    video.onloadedmetadata = () => {
      if (Number.isFinite(video.duration)) return finish();
      // Files recorded in a browser often have no length in their header: seeking far finds it.
      video.ondurationchange = () => { if (Number.isFinite(video.duration)) { video.ondurationchange = null; finish(); } };
      video.currentTime = 1e7;
    };
    video.onerror = () => { done(); reject(new Error("Trình duyệt không mở được video này.")); };
    video.src = url;
  });
}

/** Fits a size inside 720p, keeping even numbers for the encoder. */
/** MP4 or WebM up to 1080p (either way round) goes up as it is, with no re-recording. */
export function sendsAsIs(width: number, height: number) {
  return Math.min(width, height) <= 1080 && Math.max(width, height) <= 1920;
}

export function fit720(width: number, height: number) {
  const scale = Math.min(1, 720 / Math.min(width, height), 1280 / Math.max(width, height));
  const even = (n: number) => Math.max(2, Math.round(n * scale / 2) * 2);
  return { width: even(width), height: even(height) };
}
