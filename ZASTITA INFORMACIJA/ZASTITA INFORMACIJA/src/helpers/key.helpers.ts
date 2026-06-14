import crypto from "crypto";
export function setCustomKey(customKey: string): string {
  const trimmedKey = customKey.trim();
  return trimmedKey;
}
