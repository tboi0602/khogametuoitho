/** Same limit as the Worker (`MAX_MUSIC_BYTES`). */
export const MAX_MUSIC_BYTES = 20 * 1024 * 1024;

const isMp3 = (file: File) => file.type === "audio/mpeg" || file.type === "audio/mp3" || /\.mp3$/i.test(file.name);

/**
 * Checks a background music file before upload: an MP3 the browser can play, not too large.
 * The host makes it elsewhere, for example on a vocal remover site, from the clip's sound.
 */
export async function checkMusic(file: File) {
  if (!isMp3(file)) throw new Error("Nhạc nền cần là file MP3.");
  if (file.size > MAX_MUSIC_BYTES) throw new Error("File nhạc lớn hơn 20 MB.");
  try {
    const context = new OfflineAudioContext(2, 1, 44100);
    await context.decodeAudioData(await file.arrayBuffer());
  } catch { throw new Error("Trình duyệt không đọc được file MP3 này."); }
  return new Blob([file], { type: "audio/mpeg" });
}
