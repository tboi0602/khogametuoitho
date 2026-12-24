export function saveFile(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // Safari reads the URL after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
