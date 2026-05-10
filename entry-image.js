/* ============================================================
   js/entry-image.js
   Builds and returns a single image card DOM node.
   Mirrors the shelter card pattern from js_shelters.js:
   - called with data + context
   - returns a fully wired DOM element
   - caller appends it to the grid
   ============================================================ */

import { deleteImage, moveImageToFolder } from './firebase-config.js';

/**
 * Create one image card element.
 *
 * @param {Object}   img          - { id, dataUrl, filename, folderId, timestamp }
 * @param {number}   viewerIndex  - the index into the current viewer list
 * @param {Array}    folders      - current folders array for the folder <select>
 * @param {Function} onImageClick - called with (viewerIndex) when image is clicked
 * @param {Function} onError      - called with (message string) on DB errors
 *
 * @returns {HTMLElement}  the .img-card div, ready to append
 */
export function createImageCard(img, viewerIndex, folders, onImageClick, onError) {
  /* ── Wrapper ──────────────────────────────────────────────── */
  const card = document.createElement('div');
  card.className   = 'img-card new-card';  // new-card triggers entrance animation
  card.dataset.id  = img.id;

  /* ── Placeholder (shown until image loads) ──────────────────*/
  const placeholder = document.createElement('div');
  placeholder.className   = 'img-placeholder';
  placeholder.textContent = '◻';
  card.appendChild(placeholder);

  /* ── Image element ──────────────────────────────────────────*/
  const imgEl = document.createElement('img');
  imgEl.alt       = img.filename || '';
  imgEl.loading   = 'lazy';
  imgEl.onclick   = () => onImageClick(viewerIndex);
  imgEl.onload    = () => placeholder.remove();   // remove placeholder once loaded
  imgEl.onerror   = () => { placeholder.textContent = '✕'; }; // show error in placeholder
  imgEl.src       = img.dataUrl || '';            // set src last so onload fires correctly
  card.appendChild(imgEl);

  /* ── Actions overlay ────────────────────────────────────────*/
  const actions = document.createElement('div');
  actions.className = 'img-actions';

  // Delete button
  const delBtn = document.createElement('button');
  delBtn.className   = 'img-del';
  delBtn.textContent = '✕';
  delBtn.title       = 'Delete image';
  delBtn.addEventListener('click', async e => {
    e.stopPropagation();
    try {
      await deleteImage(img.id);
    } catch (err) {
      console.error('[entry-image] deleteImage failed:', err);
      onError && onError('Could not delete image');
    }
  });
  actions.appendChild(delBtn);

  // Folder selector (only if folders exist)
  if (folders.length > 0) {
    const sel = document.createElement('select');
    sel.className = 'img-fsel';

    const noneOpt       = document.createElement('option');
    noneOpt.value       = '';
    noneOpt.textContent = 'No folder';
    sel.appendChild(noneOpt);

    folders.forEach(f => {
      const opt       = document.createElement('option');
      opt.value       = f.id;
      opt.textContent = f.name;
      if (img.folderId === f.id) opt.selected = true;
      sel.appendChild(opt);
    });

    sel.addEventListener('change', async e => {
      e.stopPropagation();
      try {
        await moveImageToFolder(img.id, e.target.value || null);
      } catch (err) {
        console.error('[entry-image] moveImageToFolder failed:', err);
        onError && onError('Could not assign folder');
      }
    });

    // Prevent card click propagating through select
    sel.addEventListener('click', e => e.stopPropagation());
    actions.appendChild(sel);
  }

  card.appendChild(actions);
  return card;
}

/**
 * Update an existing image card in-place.
 * Called when Firebase fires an update for a card that already
 * exists in the DOM — avoids removing + re-adding (which would
 * re-trigger the entrance animation and cause stacking).
 *
 * @param {HTMLElement} card    - existing .img-card element
 * @param {Object}      img     - updated image data
 * @param {number}      viewerIndex
 * @param {Array}       folders
 * @param {Function}    onImageClick
 */
export function updateImageCard(card, img, viewerIndex, folders, onImageClick) {
  // Update the click handler index (viewer list may have changed)
  const imgEl = card.querySelector('img');
  if (imgEl) imgEl.onclick = () => onImageClick(viewerIndex);

  // Update folder select value
  const sel = card.querySelector('.img-fsel');
  if (sel) sel.value = img.folderId || '';
}
