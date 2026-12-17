import test from 'node:test';
import assert from 'node:assert/strict';
import { QUOTES, getRandomQuote, getDailyQuote, getQuotesByTheme } from '../src/data/quotes.js';

test('quotes dataset has valid structure and unique ids', () => {
  assert.ok(QUOTES.length >= 50, `Expected at least 50 quotes, got ${QUOTES.length}`);
  const ids = new Set();
  for (const quote of QUOTES) {
    assert.ok(typeof quote.id === 'string' && quote.id.length > 0);
    assert.ok(!ids.has(quote.id), `Duplicate quote id: ${quote.id}`);
    ids.add(quote.id);
    assert.ok(typeof quote.text === 'string' && quote.text.trim().length > 0);
    assert.ok(typeof quote.author === 'string' && quote.author.trim().length > 0);
    assert.ok(typeof quote.theme === 'string' && quote.theme.trim().length > 0);
  }
});

test('getRandomQuote avoids repeating the excluded quote id', () => {
  const first = QUOTES[0];
  const next = getRandomQuote(first.id, () => 0);
  assert.notEqual(next.id, first.id);
});

test('getDailyQuote is deterministic for the same calendar date', () => {
  const morning = getDailyQuote(new Date(2026, 11, 18, 8, 0, 0));
  const evening = getDailyQuote(new Date(2026, 11, 18, 22, 30, 0));
  const tomorrow = getDailyQuote(new Date(2026, 11, 19, 8, 0, 0));
  assert.equal(morning.id, evening.id);
  assert.notEqual(morning.id, tomorrow.id);
});

test('getQuotesByTheme filters quotes accurately', () => {
  const focusQuotes = getQuotesByTheme('focus');
  assert.ok(focusQuotes.length > 0);
  assert.ok(focusQuotes.every(q => q.theme === 'focus'));
  assert.equal(getQuotesByTheme().length, QUOTES.length);
});
