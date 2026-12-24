import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTs } from './helpers/load-ts.mjs';

const { selectRecentTurns, buildConversationDigest, compactTurnText } = loadTs('src/lib/chat-context.ts');
const { isConfirmPhrase, isCancelPhrase } = loadTs('src/lib/store-assistant.ts');

test('long chats are trimmed to a bounded window that starts with the user and alternates', () => {
  const turns = [];
  for (let i = 0; i < 80; i++) {
    turns.push({ role: 'user', text: `request ${i} ${'x'.repeat(200)}` });
    turns.push({ role: 'assistant', text: `done ${i} https://kadalink.app/store/a\n\n\u{1F4A1} Quick tips:\n• tip` });
  }
  const { recent, older } = selectRecentTurns(turns);
  assert.ok(recent.length <= 10);
  assert.equal(recent[0].role, 'user');
  assert.ok(recent.every((t, i) => i === 0 || t.role !== recent[i - 1].role));
  assert.ok(older.length > 100);
  assert.ok(!recent.some((t) => /Quick tips|https?:/.test(t.text)));
});

test('digest keeps earlier intent and saved changes, capped', () => {
  const digest = buildConversationDigest([{ role: 'user', text: 'rename the saree' }], ['Update price']);
  assert.match(digest, /rename the saree/);
  assert.match(digest, /Update price/);
  assert.ok(digest.length <= 1100);
});

test('compactTurnText hides base64 and links', () => {
  assert.equal(compactTurnText('see data:image/png;base64,AAAA and https://x.y/z'), 'see [image] and [link]');
});

test('bare approvals are recognised, new instructions are not', () => {
  for (const t of ['yes', 'yees', 'yes save this changes', 'ok go ahead', 'Yes, please.']) assert.equal(isConfirmPhrase(t), true, t);
  for (const t of ['yes and change price to 300', 'hello', 'add a product']) assert.equal(isConfirmPhrase(t), false, t);
  for (const t of ['no', 'cancel it', 'never mind']) assert.equal(isCancelPhrase(t), true, t);
});
