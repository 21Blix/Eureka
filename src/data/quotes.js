import rawQuotes from './quotes.json' with { type: 'json' };

export const QUOTES = Object.freeze(rawQuotes);

/**
 * Returns a random quote from the dataset, avoiding `excludeId` when possible.
 */
export function getRandomQuote(excludeId = null, randomFn = Math.random) {
  if (QUOTES.length === 0) return null;
  const pool = excludeId && QUOTES.length > 1
    ? QUOTES.filter(item => item.id !== excludeId)
    : QUOTES;
  const index = Math.floor(randomFn() * pool.length);
  return pool[Math.min(index, pool.length - 1)];
}

/**
 * Returns a deterministic quote for a given calendar date (local time).
 */
export function getDailyQuote(date = new Date()) {
  if (QUOTES.length === 0) return null;
  const dayKey = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
  const index = ((Math.floor(dayKey) % QUOTES.length) + QUOTES.length) % QUOTES.length;
  return QUOTES[index];
}

/**
 * Filters quotes by theme (e.g., 'focus', 'learning', 'perseverance', 'discipline', 'action', 'courage', 'curiosity').
 */
export function getQuotesByTheme(theme) {
  if (!theme) return QUOTES;
  return QUOTES.filter(item => item.theme === theme);
}
