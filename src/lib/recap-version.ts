// Shared by the web cache and the CLI checkpoint fingerprint. Keep this module client-safe.
export const generator = "claude-haiku-5-5";
export const verifier = "claude-sonnet-5-5";
export const notesVersion = "notes-v1-" + generator;
export const recapVersion = ["story-v8", "prompt-v10", notesVersion, verifier].join("-");
export const compactVersion = recapVersion + "-short";
export const currentKey = (key:string) => key.startsWith(
  (key.endsWith("-short") ? compactVersion : recapVersion) + "-");
