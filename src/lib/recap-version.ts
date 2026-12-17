// Shared by the web cache and the CLI checkpoint fingerprint. Keep this module client-safe.
export const generator = "claude-haiku-5-5";
export const verifier = "claude-sonnet-5-5";
export const recapVersion = ["story-v5", "prompt-v5", generator, verifier].join("-");
export const compactVersion = recapVersion + "-compact-v3";
export const currentKey = (key:string) => key.startsWith(
  (key.endsWith("-short") ? compactVersion : recapVersion) + "-");
