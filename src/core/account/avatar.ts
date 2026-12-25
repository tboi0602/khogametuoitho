/** Crops the picked photo to a small square before upload. */
export async function squareAvatar(file: File, size = 256): Promise<Blob> {
  const image = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const side = Math.min(image.width, image.height);
  canvas.getContext("2d")!.drawImage(
    image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size);
  image.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("avatar"))), "image/webp", 0.85));
}

export const avatarUrl = (version: number) => `/api/account/avatar?v=${version}`;
