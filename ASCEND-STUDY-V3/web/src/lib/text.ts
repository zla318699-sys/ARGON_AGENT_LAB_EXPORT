/** Small text helpers for mixed Arabic/English interfaces. */

const ARABIC_INDIC = 0x0660; // ٠
const PERSIAN = 0x06f0; // ۰

/** Students type numbers in whichever digits their keyboard has; the API reads ASCII. */
export function normalizeDigits(value: string): string {
  return value.replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (digit) => {
    const code = digit.charCodeAt(0);
    return String(code - (code >= PERSIAN ? PERSIAN : ARABIC_INDIC));
  });
}

/**
 * Wraps user text (names, tenant names) inserted into a translated sentence in a first-strong
 * isolate, the plain-text equivalent of <bdi>, so a Latin name cannot reorder an Arabic sentence.
 */
export function isolate(text: string): string {
  return `\u2068${text}\u2069`;
}
