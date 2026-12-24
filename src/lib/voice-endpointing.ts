/**
 * Pure, testable turn-endpointing & dual-threshold VAD helpers for natural, long-sentence speech.
 *
 * Solves two opposite voice UX failure modes:
 *  - Cutting off a seller mid-sentence while they pause to think of a product name, price, or phone digits.
 *  - Feeling sluggish on crisp 1-word replies ("yes", "cancel", "next").
 */

export const BARE_FAST_SILENCE_MS = 1050;
export const COMPLETE_SILENCE_MS = 1850;
export const LONG_SENTENCE_SILENCE_MS = 2350;
export const SHORT_FRAGMENT_SILENCE_MS = 2500;
export const TRAILING_HOLD_MS = 3100;
export const MAX_TURN_MS = 90_000;

const BARE_COMPLETE_COMMAND =
  /^(?:y+e+s+|y+e+a+h*|y+e+p+|y+u+p+|o+k+a*y*|sure|confirm|cancel|no+|nope|stop|next|back|done|publish|preview|hello|hi+|hey+|sheri|athe|venda|haan|nahi)[.!?\s]*$/i;

const TRAILING_CLAUSE =
  /(?:,|\.\.\.|\b(?:and|then|after|also|or|but|so|because|like|which|where|when|who|with|for|to|in|on|at|of|from|by|the|a|an|my|our|your|this|that|these|those|all|every|called|named|is|are|was|will|want|would|should|could|can|please|store|shop|website|product|item|products|items|name|names|photo|image|price|rupees?|rs|change|update|add|create|make|set|open|go|switch|back|second|first|third|number|whatsapp|pinne|ennittu|koode|allenkil|aur|phir|bhi|ya|lekin|um+|uh+|ah+|hmm+))\s*$/i;

/** Partial phone-number / digit stream in progress (e.g. "my number is 91 9846"). */
const PARTIAL_DIGIT_STREAM = /\d[\d\s-]{1,10}$/;

export function computeVadThresholds(noiseFloor: number): {
  startThreshold: number;
  continueThreshold: number;
} {
  const safeFloor = Math.max(0.002, Math.min(0.08, noiseFloor));
  return {
    startThreshold: Math.max(0.015, safeFloor * 2.6 + 0.005),
    continueThreshold: Math.max(0.01, safeFloor * 1.75 + 0.003)
  };
}

/**
 * Returns how many milliseconds of silence to wait before finalizing the seller's spoken turn.
 */
export function computeRequiredSilenceMs(opts: {
  transcript: string;
  turnElapsedMs: number;
}): { requiredMs: number; reason: 'fast' | 'trailing' | 'fragment' | 'long' | 'normal' } {
  const clean = opts.transcript.trim();
  if (!clean) {
    // No browser STT caption yet (common for Malayalam/Hindi/Arabic or quiet start): give a generous pause
    return {
      requiredMs: opts.turnElapsedMs >= 7000 ? LONG_SENTENCE_SILENCE_MS : COMPLETE_SILENCE_MS + 350,
      reason: opts.turnElapsedMs >= 7000 ? 'long' : 'normal'
    };
  }

  if (BARE_COMPLETE_COMMAND.test(clean) && opts.turnElapsedMs < 3500) {
    return { requiredMs: BARE_FAST_SILENCE_MS, reason: 'fast' };
  }

  if (TRAILING_CLAUSE.test(clean)) {
    return { requiredMs: TRAILING_HOLD_MS, reason: 'trailing' };
  }

  // Mid-way through dictating a WhatsApp number (4-9 digits so far, not yet a full 10-12 digit number)
  if (PARTIAL_DIGIT_STREAM.test(clean)) {
    const trailingDigits = clean.match(/\d[\d\s-]*$/)?.[0].replace(/\D/g, '') || '';
    if (trailingDigits.length >= 4 && trailingDigits.length < 10) {
      return { requiredMs: TRAILING_HOLD_MS, reason: 'trailing' };
    }
  }

  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length <= 2 && opts.turnElapsedMs < 4000) {
    return { requiredMs: SHORT_FRAGMENT_SILENCE_MS, reason: 'fragment' };
  }

  if (opts.turnElapsedMs >= 8000 || words.length >= 10) {
    return { requiredMs: LONG_SENTENCE_SILENCE_MS, reason: 'long' };
  }

  return { requiredMs: COMPLETE_SILENCE_MS, reason: 'normal' };
}
