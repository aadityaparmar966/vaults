/* ============================================================
   js/entry-folder.js
   Builds and returns a single folder card DOM node.
   ============================================================ */

import { deleteFolder } from './firebase-config.js';

/**
 * Create one folder card element.
 *
 * @param {Object}   folder        - { id, name, createdAt }
 * @param {number}   imageCount    - how many images belong to this folder
 * @param {Function} onFolderClick - called with (folderId) when card is clicked
 * @param {Function} onError       - called with (message string) on DB errors
 *
 * @returns {HTMLElement} the .fold-card div, ready to append
 */
export function createFolderCard(folder, imageCount, onFolderClick, onError) {
  const card = document.createElement('div');
  card.className  = 'fold-card new-card';
  card.dataset.id = folder.id;

  // Icon
  const ico       = document.createElement('div');
  ico.className   = 'fold-ico';
  ico.textContent = '◫';
  card.appendChild(ico);

  // Info block
  const info = document.createElement('div');
  info.className = 'fold-info';

  const nameEl       = document.createElement('span');
  nameEl.className   = 'fold-name';
  nameEl.textContent = folder.name;

  const countEl       = document.createElement('span');
  countEl.className   = 'fold-ct';
  countEl.textContent = formatCount(imageCount);

  info.append(nameEl, countEl);
  card.appendChild(info);

  // Delete button
  const delBtn       = document.createElement('button');
  delBtn.className   = 'fold-del';
  delBtn.textContent = '✕';
  delBtn.title       = 'Delete folder';
  delBtn.addEventListener('click', async e => {
    e.stopPropagation();
    try {
      await deleteFolder(folder.id);
    } catch (err) {
      console.error('[entry-folder] deleteFolder failed:', err);
      onError && onError('Could not delete folder');
    }
  });
  card.appendChild(delBtn);

  // Card click → navigate to gallery filtered by this folder
  card.addEventListener('click', e => {
    if (e.target.classList.contains('fold-del')) return;
    onFolderClick(folder.id);
  });

  return card;
}

/**
 * Update the image count on an existing folder card in-place.
 *
 * @param {HTMLElement} card
 * @param {number}      imageCount
 */
export function updateFolderCard(card, imageCount) {
  const countEl = card.querySelector('.fold-ct');
  if (countEl) countEl.textContent = formatCount(imageCount);
}

function formatCount(n) {
  return `${n} image${n !== 1 ? 's' : ''}`;
}
