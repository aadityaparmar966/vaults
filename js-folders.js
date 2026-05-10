/* ============================================================
   js/js-folders.js
   Folders section — create, listen, reconcile grid.
   ============================================================ */

import { addFolder, listenFolders, listenImages } from './firebase-config.js';
import { createFolderCard, updateFolderCard } from './entry-folder.js';
import { showToast } from './utils.js';

/* ── State ───────────────────────────────────────────────────── */
let allFolders = [];
let allImages  = [];

/* ── Callbacks ───────────────────────────────────────────────── */
let onFolderClickCallback = null; // set by app.js to navigate to gallery

/* ── Init ────────────────────────────────────────────────────── */
export function initFolders(onFolderClick) {
  onFolderClickCallback = onFolderClick;
  setupCreateForm();

  listenFolders(folders => {
    allFolders = folders;
    renderFolders();
  });

  // Need image counts — listen to images too
  listenImages(images => {
    allImages = images;
    // Re-render to update counts on existing cards
    renderFolders();
  });
}

/* ── Create form ─────────────────────────────────────────────── */
function setupCreateForm() {
  const inp = document.getElementById('fold-inp');
  const btn = document.getElementById('fold-add');
  if (!inp || !btn) return;

  btn.addEventListener('click', async () => {
    const name = inp.value.trim();
    if (!name) return;
    try {
      await addFolder(name);
      inp.value = '';
    } catch (err) {
      console.error('[js-folders] addFolder failed:', err);
      showToast('Could not create folder');
    }
  });

  inp.addEventListener('keydown', e => {
    if (e.key === 'Enter') btn.click();
  });
}

/* ── Grid render (DOM reconciliation) ───────────────────────── */
function renderFolders() {
  const grid  = document.getElementById('fold-grid');
  const empty = document.getElementById('fold-empty');
  if (!grid || !empty) return;

  if (allFolders.length === 0) {
    grid.innerHTML     = '';
    empty.style.display = 'flex';
    return;
  }
  empty.style.display = 'none';

  // Step 1: map existing cards
  const existing = {};
  Array.from(grid.querySelectorAll('.fold-card[data-id]')).forEach(card => {
    existing[card.dataset.id] = card;
  });

  // Step 2: remove deleted folders
  const wantedIds = new Set(allFolders.map(f => f.id));
  Object.keys(existing).forEach(id => {
    if (!wantedIds.has(id)) { existing[id].remove(); delete existing[id]; }
  });

  // Step 3: insert new / reorder existing
  allFolders.forEach(folder => {
    const count = allImages.filter(img => img.folderId === folder.id).length;

    if (existing[folder.id]) {
      updateFolderCard(existing[folder.id], count);
      grid.appendChild(existing[folder.id]); // reorder
    } else {
      const card = createFolderCard(folder, count, handleFolderClick, showToast);
      grid.appendChild(card);
    }
  });
}

/* ── Navigation callback ─────────────────────────────────────── */
function handleFolderClick(folderId) {
  if (onFolderClickCallback) onFolderClickCallback(folderId);
}
