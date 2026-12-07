/**
 * Short-window duplicate guard shared by the public enquiry routes.
 *
 * Identical payloads submitted within a few seconds (double-clicks, repeated
 * requests, browser retries) are answered with the original success response
 * so the customer never receives duplicate notification emails.
 */

const WINDOW_MS = 30 * 1000;
const MAX_ENTRIES = 500;
const store = new Map();

function purge() {
  const now = Date.now();
  for (const [key, entry] of store) {
    if (now - entry.at > WINDOW_MS) store.delete(key);
  }
}

/** Returns the remembered response for this key, or null. */
function findRecent(key) {
  purge();
  const entry = store.get(key);
  return entry ? entry.response : null;
}

/** Remembers a response for this key for the duration of the window. */
function rememberRecent(key, response) {
  purge();
  if (store.size >= MAX_ENTRIES) {
    const oldest = store.keys().next().value;
    store.delete(oldest);
  }
  store.set(key, { at: Date.now(), response });
}

module.exports = { findRecent, rememberRecent, WINDOW_MS };
