// The picture on a prepared clip's card: one frame of the video, made in the host's browser.

const WIDTH = 320;
const TIMEOUT_MS = 20_000;

/** Where to take the frame: a little way in, past black openings and title cards. */
export const thumbTime = (duration: number) => duration > 0 ? Math.min(Math.max(1, duration * 0.2), Math.max(0, duration - 0.1), 8) : 0;

/** Loads the video, jumps to `thumbTime` and draws that frame into a 320 px wide JPEG. */
export function makeThumb(src: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    const timer = setTimeout(() => done(new Error("Hết thời gian lấy ảnh.")), TIMEOUT_MS);
    function done(error: Error | null, blob?: Blob) {
      clearTimeout(timer);
      video.removeAttribute("src");
      video.load();
      if (error || !blob) reject(error ?? new Error("Không lấy được ảnh.")); else resolve(blob);
    }
    video.onerror = () => done(new Error("Không mở được video."));
    video.onloadedmetadata = () => { video.currentTime = thumbTime(video.duration); };
    video.onseeked = () => {
      if (!video.videoWidth) return done(new Error("Video không có hình."));
      const canvas = document.createElement("canvas");
      canvas.width = WIDTH;
      canvas.height = Math.round(WIDTH * video.videoHeight / video.videoWidth);
      canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(blob => done(null, blob ?? undefined), "image/jpeg", 0.72);
    };
    video.src = src;
  });
}
