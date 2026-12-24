/**
 * Conversation-context management for the seller assistant.
 *
 * Principles (standard for production chat agents):
 *  1. The UI keeps the FULL history; the model only receives a small, budgeted slice.
 *  2. Facts that must be right (stores, products, prices, draft) come from LIVE STATE injected in the system
 *     prompt, never from old chat text - so forgetting old turns is safe.
 *  3. Recent turns are kept verbatim (token budget, not a fixed count); older turns are condensed into a short
 *     deterministic digest (past requests + changes already saved) so long-running intent isn't lost.
 *  4. Noise (tips blocks, URLs, base64, status chatter) is stripped before it costs tokens.
 */

export interface ContextTurn {
  role: 'user' | 'assistant';
  text: string;
}

export const CONTEXT_TOKEN_BUDGET = 1400; // ~5.6k characters of verbatim history
export const CONTEXT_MAX_TURNS = 10;
export const CONTEXT_MAX_TURN_CHARS = 600;
export const DIGEST_MAX_CHARS = 1100;

const approxTokens = (text: string) => Math.ceil(text.length / 4);

/** Removes content that wastes tokens without helping the model understand the conversation. */
export function compactTurnText(text: string, maxChars = CONTEXT_MAX_TURN_CHARS): string {
  let out = text
    .replace(/\n*\u{1F4A1}\s*Quick tips:[\s\S]*$/u, '') // coaching block is UI-only
    .replace(/data:[a-z]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+/gi, '[image]')
    .replace(/https?:\/\/[^\s)]+/g, '[link]')
    .replace(/^\s*\u{1F399}\uFE0F?\s*/u, '') // mic prefix on transcribed user turns
    .replace(/\s+/g, ' ')
    .trim();
  if (out.length > maxChars) {
    const head = Math.floor(maxChars * 0.7);
    const tail = maxChars - head - 3;
    out = `${out.slice(0, head)}...${out.slice(-tail)}`;
  }
  return out;
}

/** Messages that are pure UI chatter and should never be sent to the model. */
export function isTransientMessageId(id: string): boolean {
  return /^(?:welcome|wait-|placeholder-|cancelled-|saved-|deleted-|created-)/.test(id);
}

/**
 * Picks the newest turns that fit the token budget, guarantees the window starts with a user turn and strictly
 * alternates roles (some providers reject consecutive same-role messages).
 */
export function selectRecentTurns(
  turns: ContextTurn[],
  opts?: { tokenBudget?: number; maxTurns?: number }
): { recent: ContextTurn[]; older: ContextTurn[] } {
  const tokenBudget = opts?.tokenBudget ?? CONTEXT_TOKEN_BUDGET;
  const maxTurns = opts?.maxTurns ?? CONTEXT_MAX_TURNS;

  const cleaned = turns
    .map((t) => ({ role: t.role, text: compactTurnText(t.text) }))
    .filter((t) => t.text.length > 0);

  let used = 0;
  let startIdx = cleaned.length;
  for (let i = cleaned.length - 1; i >= 0; i--) {
    const cost = approxTokens(cleaned[i].text) + 4;
    if (cleaned.length - i > maxTurns || (used + cost > tokenBudget && startIdx < cleaned.length)) break;
    used += cost;
    startIdx = i;
  }

  while (startIdx < cleaned.length && cleaned[startIdx].role !== 'user') startIdx++;

  const recent: ContextTurn[] = [];
  for (const turn of cleaned.slice(startIdx)) {
    const last = recent[recent.length - 1];
    if (last && last.role === turn.role) last.text = `${last.text} ${turn.text}`.slice(0, CONTEXT_MAX_TURN_CHARS * 2);
    else recent.push({ ...turn });
  }
  return { recent, older: cleaned.slice(0, startIdx) };
}

/**
 * Deterministic memory of what happened before the verbatim window: the seller's earlier requests and the
 * changes already saved. No extra model call, so it costs nothing and cannot hallucinate.
 */
export function buildConversationDigest(older: ContextTurn[], savedChangeSummaries: string[]): string {
  const requests = older
    .filter((t) => t.role === 'user')
    .slice(-8)
    .map((t) => `- ${t.text.slice(0, 110)}`);
  const saved = savedChangeSummaries.slice(-6).map((s) => `- ${compactTurnText(s, 110)}`);

  const parts: string[] = [];
  if (requests.length) parts.push(`Seller's earlier requests (oldest first):\n${requests.join('\n')}`);
  if (saved.length) parts.push(`Changes already saved earlier:\n${saved.join('\n')}`);
  return parts.join('\n').slice(0, DIGEST_MAX_CHARS);
}
