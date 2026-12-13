// Next static export on Windows may write nested segment files while the
// browser prefetches their dotted names. Keep native flat exports untouched.
import { constants } from "node:fs";
import { copyFile, readdir } from "node:fs/promises";
import { join, sep } from "node:path";

const root = "out";
for (const name of await readdir(root, { recursive: true })) {
  if (!name.endsWith(".txt")) continue;
  const segments = name.split(sep);
  const index = segments.findIndex(part => part.startsWith("__next."));
  if (index < 0 || index === segments.length - 1) continue;
  const target = join(root, ...segments.slice(0, index), segments.slice(index).join("."));
  try {
    await copyFile(join(root, name), target, constants.COPYFILE_EXCL);
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  }
}
