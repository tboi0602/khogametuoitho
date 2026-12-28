/** Plays one stretch of the clip and pauses at its end. Returns a function that stops it early. */
export function playRange(video: HTMLVideoElement, start: number, end: number) {
  let frame = 0;
  const watch = () => {
    if (video.currentTime >= end || video.paused) { video.pause(); return; }
    frame = requestAnimationFrame(watch);
  };
  video.currentTime = start;
  void video.play().then(() => { frame = requestAnimationFrame(watch); }, () => {});
  return () => { cancelAnimationFrame(frame); video.pause(); };
}
