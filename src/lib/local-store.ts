import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";

export function readFileOr<T>(file: string, fallback: T): T {
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : fallback;
}

export function writeFile(file: string, next: unknown) {
  writeFileSync(file + ".tmp", JSON.stringify(next, null, 2) + "\n");
  renameSync(file + ".tmp", file);
}

// No asynchronous gaps during a read/modify/write in the local Node server.
export function updateFile<T>(file: string, fallback: T, change: (current: T) => T) {
  writeFile(file, change(readFileOr(file, fallback)));
}
