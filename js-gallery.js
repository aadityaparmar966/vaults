/* ============================================================
   js/js-gallery.js
   Gallery section — upload, filter, reconcile grid.

   THE FIX for stacking:
   We use the exact same pattern as js_shelters.js:
     container.innerHTML = shelters.map(...).join('')
   BUT we cannot use innerHTML here because we have real event
   listeners on each card. Instead we do DOM reconciliation:
     1. Build a map of existing cards keyed by Firebase id.
     2. Remove cards that are no longer in the data.
     3. For each item in the new list:
        - If card exists → updateImageCard() and reorder.
        - If card is new → createImageCard() and append.
   This way each card is created ONCE, gets ONE entrance animation,
   and Firebase real-time updates never cause stacking.
   ============================================================ */

import { addImage, listenImages, listenFolders } from './firebase-config.js';
import { createImageCard, updateImageCard } from './entry-image.js';
import { openViewer } from './viewer.js';
import { showToast } from './utils.js';

/* ── State ───────────────────────────────────────────────────── */
let allImages    = [];
let allFolders   = [];
let activeFolder = null;  // null = All
let viewerList   = [];    // current filtered list shown in viewer

/* ── DOM refs ────────────────────────────────────────────────── */
const galGrid    = () => document.getElementById('gal-grid');
const galEmpty   = () => document.getElementById('gal-empty');
const filterRow  = () => document.getElementById('filter-row');
const progBar    = () => document.getElementById('prog-bar');
const uploadBtn  = () => document.getElementById('upload-btn');
const uploadInp  = () => document.getElementById('upload-inp');
const uploadLbl  = () => document.getElementById('upload-lbl');

/* ── Init ────────────────────────────────────────────────────── */
export function initGallery(folderState) {
  // folderState is a shared object from app.js so gallery knows current folders
  // and so folder nav from folders-section can set activeFolder here
  setupUpload();

  // Subscribe to real-time image updates
  listenImages(images => {
    allImages = images;
    renderGallery();
  });

  // Subscribe to folders to build filter chips and folder selects
  listenFolders(folders => {
    allFolders = folders;
    renderFilterChips();
    renderGallery(); // re-render so folder selects are updated
  });
}

/** Called by folders section when user clicks a folder card */
export function setGalleryFolder(folderId) {
  activeFolder = folderId;
  renderFilterChips();
  renderGallery();
}

/* ── Upload ──────────────────────────────────────────────────── */
function setupUpload() {
  const btn = uploadBtn();
  const inp = uploadInp();
  if (!btn || !inp) return;

  btn.addEventListener('click', () => inp.click());

  inp.addEventListener('change', async () => {
    const files = Array.from(inp.files);
    if (!files.length) return;

    const bar = progBar();
    btn.disabled = true;
    if (bar) bar.style.opacity = '1';

    for (let i = 0; i < files.length; i++) {
      if (uploadLbl()) {
        uploadLbl().textContent = files.length > 1
          ? `Uploading ${i + 1} / ${files.length}…`
          : 'Uploading…';
      }
      try {
        await addImage(files[i], activeFolder, pct => {
          const overall = ((i + pct / 100) / files.length) * 100;
          if (bar) bar.style.setProperty('--p', `${overall}%`);
        });
      } catch (err) {
        console.error('[js-gallery] upload failed:', err);
        showToast(`Upload failed: ${files[i].name}`);
      }
    }

    if (bar) {
      bar.style.setProperty('--p', '100%');
      setTimeout(() => { bar.style.opacity = '0'; bar.style.setProperty('--p', '0%'); }, 600);
    }
    if (uploadLbl()) uploadLbl().textContent = '+ Add Images';
    btn.disabled = false;
    inp.value = '';
  });
}

/* ── Filter chips ────────────────────────────────────────────── */
function renderFilterChips() {
  const row = filterRow();
  if (!row) return;
  row.innerHTML = '';

  // "All" chip
  const allChip       = document.createElement('button');
  allChip.className   = 'chip' + (activeFolder === null ? ' on' : '');
  allChip.textContent = 'All';
  allChip.addEventListener('click', () => {
    activeFolder = null;
    renderFilterChips();
    renderGallery();
  });
  row.appendChild(allChip);

  // One chip per folder
  allFolders.forEach(f => {
    const chip       = document.createElement('button');
    chip.className   = 'chip' + (activeFolder === f.id ? ' on' : '');
    chip.textContent = f.name;
    chip.addEventListener('click', () => {
      activeFolder = f.id;
      renderFilterChips();
      renderGallery();
    });
    row.appendChild(chip);
  });
}

/* ── Gallery grid render (DOM reconciliation) ────────────────── */
function renderGallery() {
  const grid  = galGrid();
  const empty = galEmpty();
  if (!grid || !empty) return;

  // Filter images
  const visible = activeFolder
    ? allImages.filter(img => img.folderId === activeFolder)
    : allImages;

  // Update viewer list (used when opening the modal)
  viewerList = visible;

  if (visible.length === 0) {
    grid.innerHTML = '';
    empty.style.display = 'flex';
    return;
  }
  empty.style.display = 'none';

  /* ── Reconciliation (the shelter pattern, adapted for DOM nodes) ── */

  // Step 1: map currently rendered cards by id
  const existing = {};
  Array.from(grid.querySelectorAll('.img-card[data-id]')).forEach(card => {
    existing[card.dataset.id] = card;
  });

  // Step 2: remove cards that are no longer in the visible list
  const wantedIds = new Set(visible.map(img => img.id));
  Object.keys(existing).forEach(id => {
    if (!wantedIds.has(id)) {
      existing[id].remove();
      delete existing[id];
    }
  });

  // Step 3: insert new cards, reorder existing cards
  visible.forEach((img, idx) => {
    if (existing[img.id]) {
      // Card already exists — update in-place, then reorder by appending
      // (appendChild moves an existing node without cloning)
      updateImageCard(existing[img.id], img, idx, allFolders, handleImageClick);
      grid.appendChild(existing[img.id]);
    } else {
      // Brand-new card — create it (gets entrance animation once)
      const card = createImageCard(img, idx, allFolders, handleImageClick, showToast);
      grid.appendChild(card);
    }
  });
}

/* ── Viewer callback ──────────────────────────────────────────── */
function handleImageClick(idx) {
  openViewer(viewerList, idx);
}
