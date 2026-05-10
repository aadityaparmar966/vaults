/* ============================================================
   js/app.js
   Root entry point — loaded as type="module" from vault.html.
   Orchestrates:
     • Entry screen (9-dot grid)
     • Keypad + PIN check
     • Vault navigation (sidebar + mobile topbar)
     • Starts gallery / folders / messages modules on unlock
   ============================================================ */

import { initViewer }   from './viewer.js';
import { initGallery, setGalleryFolder } from './js-gallery.js';
import { initFolders }  from './js-folders.js';
import { initMessages } from './entry-message.js';
import { showScreen }   from './utils.js';

const PIN = '2127';

/* ── Boot ────────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  buildEntryGrid();
  initKeypad();
  initViewer();
  initNavigation();
  initMobileSidebar();
  showScreen('screen-entry');
});

/* ── Entry grid (9 dots, only dot 7 is active) ───────────────── */
function buildEntryGrid() {
  const grid = document.getElementById('entry-grid');
  if (!grid) return;

  for (let i = 0; i < 9; i++) {
    const btn = document.createElement('button');
    btn.className = 'grid-btn';

    if (i === 6) { // 7th button (0-indexed = 6)
      btn.addEventListener('click', () => {
        btn.classList.add('lit');
        setTimeout(() => showScreen('screen-keypad', 360), 260);
      });
    }
    // All other buttons: no listener at all (completely silent)
    grid.appendChild(btn);
  }
}

/* ── Keypad ──────────────────────────────────────────────────── */
function initKeypad() {
  let buffer = '';
  const dots = document.querySelectorAll('.pin-dot');

  function updateDots() {
    dots.forEach((d, i) => d.classList.toggle('on', i < buffer.length));
  }

  document.querySelectorAll('.key').forEach(btn => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.v;

      if (v === 'del') {
        buffer = buffer.slice(0, -1);
        updateDots();
        return;
      }

      if (buffer.length >= 4) return;
      buffer += v;
      updateDots();

      if (buffer.length === 4) {
        if (buffer === PIN) {
          setTimeout(enterVault, 300);
        } else {
          // Silent failure — just reset after a short pause
          setTimeout(() => { buffer = ''; updateDots(); }, 500);
        }
      }
    });
  });
}

/* ── Enter vault ─────────────────────────────────────────────── */
function enterVault() {
  showScreen('screen-vault', 160);

  // Start all three sections (they each set up their own Firebase listeners)
  initGallery();
  initFolders(folderId => {
    // When user clicks a folder card → go to gallery filtered by that folder
    setGalleryFolder(folderId);
    navigateTo('gallery');
  });
  initMessages();

  navigateTo('gallery');
}

/* ── Navigation ──────────────────────────────────────────────── */
function initNavigation() {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.sec));
  });
}

function navigateTo(section) {
  // Highlight active nav button (sidebar + mobile topbar if present)
  document.querySelectorAll('.nav-btn').forEach(b =>
    b.classList.toggle('active', b.dataset.sec === section)
  );

  // Show/hide sections
  document.querySelectorAll('.sec').forEach(s =>
    s.classList.toggle('on', s.id === `sec-${section}`)
  );

  // Close mobile sidebar on navigation
  closeMobileSidebar();
}

// Expose for use by folder click callback
window._navigateTo = navigateTo;

/* ── Mobile sidebar ──────────────────────────────────────────── */
function initMobileSidebar() {
  const menuBtn  = document.getElementById('menu-btn');
  const overlay  = document.getElementById('sidebar-overlay');

  if (menuBtn)  menuBtn.addEventListener('click', toggleMobileSidebar);
  if (overlay)  overlay.addEventListener('click', closeMobileSidebar);
}

function toggleMobileSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('sidebar-overlay').classList.toggle('open');
}

function closeMobileSidebar() {
  document.getElementById('sidebar')?.classList.remove('open');
  document.getElementById('sidebar-overlay')?.classList.remove('open');
}
