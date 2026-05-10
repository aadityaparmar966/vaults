/* ============================================================
   js/entry-message.js
   Builds and returns a single message card DOM node.
   ============================================================ */

import { deleteMessage } from './firebase-config.js';

/**
 * Create one message card element.
 *
 * @param {Object}   msg     - { id, text, timestamp }
 * @param {Function} onError - called with (message string) on DB errors
 *
 * @returns {HTMLElement} the .msg-card div, ready to append
 */
export function createMessageCard(msg, onError) {
  const card       = document.createElement('div');
  card.className   = 'msg-card new-card';
  card.dataset.id  = msg.id;

  // Body text (safe HTML — no user HTML injection)
  const body       = document.createElement('div');
  body.className   = 'msg-body';
  body.textContent = msg.text; // textContent is XSS-safe

  // Meta row
  const meta = document.createElement('div');
  meta.className = 'msg-meta';

  const dateEl       = document.createElement('span');
  dateEl.className   = 'msg-date';
  dateEl.textContent = formatTimestamp(msg.timestamp);

  const delBtn       = document.createElement('button');
  delBtn.className   = 'msg-del';
  delBtn.textContent = '✕';
  delBtn.title       = 'Delete message';
  delBtn.addEventListener('click', async () => {
    try {
      await deleteMessage(msg.id);
    } catch (err) {
      console.error('[entry-message] deleteMessage failed:', err);
      onError && onError('Could not delete message');
    }
  });

  meta.append(dateEl, delBtn);
  card.append(body, meta);
  return card;
}

/* ── Helpers ─────────────────────────────────────────────────── */
function formatTimestamp(ts) {
  const d = new Date(ts || Date.now());
  const date = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const time = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  return `${date} · ${time}`;
}
