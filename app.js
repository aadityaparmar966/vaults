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
  console.log('[app.js] Initializing...');
  buildEntryGrid();
  initKeypad();
  initViewer();
  initNavigation();
  initMobileSidebar();
  showScreen('screen-entry');
  console.log('[app.js] Ready. Waiting for entry...');
});

/* ── Entry grid (9 dots, only dot 7 is active) ───────────────── */
function buildEntryGrid() {
  const grid = document.getElementById('entry-grid');
  if (!grid) {
    console.error('[app.js] entry-grid not found');
    return;
  }

  console.log('[app.js] Building entry grid...');
  
  // Clear any existing
  grid.innerHTML = '';

  for (let i = 0; i < 9; i++) {
    const btn = document.createElement('button');
    btn.className = 'grid-btn';
    btn.setAttribute('type', 'button');
    btn.setAttribute('aria-label', `Entry button ${i + 1}`);

    if (i === 6) { // 7th button (0-indexed = 6)
      console.log('[app.js] Button 7 set as active entry point');
      btn.addEventListener('click', () => {
        console.log('[app.js] Entry button clicked');
        btn.classList.add('lit');
        setTimeout(() => showScreen('screen-keypad', 360), 260);
      });
    }
    // All other buttons: no listener at all (completely silent)
    grid.appendChild(btn);
  }
  
  console.log('[app.js] Entry grid built with 9 buttons');
}

/* ── Keypad ──────────────────────────────────────────────────── */
function initKeypad() {
  let buffer = '';
  const dots = document.querySelectorAll('.pin-dot');
  console.log(`[app.js] Keypad initialized with ${dots.length} dots`);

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
        console.log('[app.js] PIN entered, validating...');
        if (buffer === PIN) {
          console.log('[app.js] PIN correct!');
          setTimeout(enterVault, 300);
        } else {
          // Silent failure — just reset after a short pause
          console.log('[app.js] PIN incorrect, resetting');
          setTimeout(() => { buffer = ''; updateDots(); }, 500);
        }
      }
    });
  });
}

/* ── Enter vault ─────────────────────────────────────────────── */
function enterVault() {
  console.log('[app.js] Entering vault...');
  showScreen('screen-vault', 160);

  // Start all three sections with proper error handling
  try {
    console.log('[app.js] Initializing gallery...');
    initGallery();
    
    console.log('[app.js] Initializing folders...');
    initFolders(folderId => {
      console.log(`[app.js] Folder clicked: ${folderId}`);
      setGalleryFolder(folderId);
      navigateTo('gallery');
    });
    
    console.log('[app.js] Initializing messages...');
    initMessages();

    navigateTo('gallery');
    console.log('[app.js] Vault fully initialized');
  } catch (err) {
    console.error('[app.js] Error initializing vault:', err);
  }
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
