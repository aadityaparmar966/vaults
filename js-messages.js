/* ============================================================
   js/js-messages.js
   Messages section — save, listen, reconcile list.
   ============================================================ */

import { addMessage, listenMessages } from './firebase-config.js';
import { createMessageCard } from './entry-message.js';
import { showToast } from './utils.js';

/* ── Init ────────────────────────────────────────────────────── */
export function initMessages() {
  setupSaveForm();

  listenMessages(messages => {
    renderMessages(messages);
  });
}

/* ── Save form ───────────────────────────────────────────────── */
function setupSaveForm() {
  const inp = document.getElementById('msg-inp');
  const btn = document.getElementById('msg-save');
  if (!inp || !btn) return;

  btn.addEventListener('click', async () => {
    const text = inp.value.trim();
    if (!text) return;
    try {
      await addMessage(text);
      inp.value = '';
      inp.style.height = 'auto';
    } catch (err) {
      console.error('[js-messages] addMessage failed:', err);
      showToast('Could not save message');
    }
  });

  inp.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      btn.click();
    }
  });

  // Auto-resize textarea
  inp.addEventListener('input', function () {
    this.style.height = 'auto';
    this.style.height = this.scrollHeight + 'px';
  });
}

/* ── List render (DOM reconciliation) ───────────────────────── */
function renderMessages(messages) {
  const list  = document.getElementById('msg-list');
  const empty = document.getElementById('msg-empty');
  if (!list || !empty) return;

  if (messages.length === 0) {
    list.innerHTML     = '';
    empty.style.display = 'flex';
    return;
  }
  empty.style.display = 'none';

  // Step 1: map existing cards
  const existing = {};
  Array.from(list.querySelectorAll('.msg-card[data-id]')).forEach(card => {
    existing[card.dataset.id] = card;
  });

  // Step 2: remove deleted messages
  const wantedIds = new Set(messages.map(m => m.id));
  Object.keys(existing).forEach(id => {
    if (!wantedIds.has(id)) { existing[id].remove(); delete existing[id]; }
  });

  // Step 3: insert new / reorder (newest first = listenMessages already reversed)
  messages.forEach(msg => {
    if (existing[msg.id]) {
      list.appendChild(existing[msg.id]); // reorder if needed
    } else {
      const card = createMessageCard(msg, showToast);
      list.appendChild(card);
    }
  });
}
