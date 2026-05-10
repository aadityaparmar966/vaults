/* ============================================================
   js/viewer.js
   Self-contained image viewer modal.
   Call initViewer() once, then openViewer(list, startIndex).
   ============================================================ */

/* ── State ───────────────────────────────────────────────────── */
let viewerList  = [];
let viewerIdx   = 0;

// Zoom / pan
let Z = 1, PX = 0, PY = 0;
const ZMIN = 1, ZMAX = 8;

// Mouse drag
let dragging = false, dStartX = 0, dStartY = 0, panX0 = 0, panY0 = 0;

// Touch pinch
let touchList = [], pinchDist0 = 0, pinchZ0 = 1, pinchPX0 = 0, pinchPY0 = 0;
let touchX0 = 0, touchY0 = 0;
let lastTap = 0;

/* ── DOM references (set in initViewer) ──────────────────────── */
let backdrop, card, imgArea, vcImg, vcClose, vcPrev, vcNext, vcCounter, vcBadge, vcReset, vcFilename, vcMeta;

/* ── Public API ──────────────────────────────────────────────── */

/** Call once after DOM ready. */
export function initViewer() {
  backdrop    = document.getElementById('viewer-backdrop');
  card        = document.getElementById('viewer-card');
  imgArea     = document.getElementById('vc-img-area');
  vcImg       = document.getElementById('vc-img');
  vcClose     = document.getElementById('vc-close');
  vcPrev      = document.getElementById('vc-prev');
  vcNext      = document.getElementById('vc-next');
  vcCounter   = document.getElementById('vc-counter');
  vcBadge     = document.getElementById('vc-zoom-badge');
  vcReset     = document.getElementById('vc-reset-zoom');
  vcFilename  = document.getElementById('vc-filename');
  vcMeta      = document.getElementById('vc-meta');

  vcClose.addEventListener('click', closeViewer);
  vcPrev.addEventListener('click',  () => goImage(-1));
  vcNext.addEventListener('click',  () => goImage(1));
  vcReset.addEventListener('click', resetZoom);

  // Click backdrop (outside card) to close
  backdrop.addEventListener('click', e => { if (e.target === backdrop) closeViewer(); });

  // Keyboard
  document.addEventListener('keydown', e => {
    if (!backdrop.classList.contains('open')) return;
    if (e.key === 'Escape')      { Z > 1 ? resetZoom() : closeViewer(); }
    if (e.key === 'ArrowLeft')   goImage(-1);
    if (e.key === 'ArrowRight')  goImage(1);
    if (e.key === '+' || e.key === '=') { applyZoomStep(1.25); }
    if (e.key === '-')                  { applyZoomStep(1 / 1.25); }
  });

  // Wheel zoom (zooms toward cursor position)
  imgArea.addEventListener('wheel', e => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.14 : 1 / 1.14;
    const rect   = vcImg.getBoundingClientRect();
    const cx     = e.clientX - (rect.left + rect.width  / 2);
    const cy     = e.clientY - (rect.top  + rect.height / 2);
    setZoomAt(Z * factor, cx / Z, cy / Z);
    applyTransform(false);
    updateZoomUI();
  }, { passive: false });

  // Mouse drag
  imgArea.addEventListener('mousedown', e => {
    if (Z <= 1) return;
    e.preventDefault();
    dragging = true; dStartX = e.clientX; dStartY = e.clientY; panX0 = PX; panY0 = PY;
    imgArea.classList.add('dragging');
  });
  window.addEventListener('mousemove', e => {
    if (!dragging) return;
    PX = panX0 + (e.clientX - dStartX);
    PY = panY0 + (e.clientY - dStartY);
    clampPan(); applyTransform(false);
  });
  window.addEventListener('mouseup', () => { dragging = false; imgArea.classList.remove('dragging'); });

  // Double-click toggle zoom
  imgArea.addEventListener('dblclick', e => {
    if (Z > 1) { resetZoom(); return; }
    const rect = vcImg.getBoundingClientRect();
    const cx   = e.clientX - (rect.left + rect.width  / 2);
    const cy   = e.clientY - (rect.top  + rect.height / 2);
    setZoomAt(2.8, cx, cy);
    applyTransform(true); updateZoomUI();
  });

  // Touch events
  imgArea.addEventListener('touchstart',  onTouchStart,  { passive: true  });
  imgArea.addEventListener('touchmove',   onTouchMove,   { passive: false });
  imgArea.addEventListener('touchend',    onTouchEnd,    { passive: true  });
}

/**
 * Open the viewer.
 * @param {Array}  list  - array of image objects { id, dataUrl, filename, timestamp }
 * @param {number} index - which image to start on
 */
export function openViewer(list, index) {
  viewerList = list;
  viewerIdx  = index;
  resetZoom();
  loadImage();
  backdrop.classList.add('open');
  document.body.style.overflow = 'hidden';
}

export function closeViewer() {
  backdrop.classList.remove('open');
  document.body.style.overflow = '';
  resetZoom();
}

/* ── Image loading ───────────────────────────────────────────── */
function loadImage() {
  const img = viewerList[viewerIdx];
  if (!img) return;

  vcImg.classList.remove('loaded');
  vcImg.src    = img.dataUrl || '';
  vcImg.onload = () => vcImg.classList.add('loaded');

  if (vcFilename) vcFilename.textContent = img.filename || 'Image';
  if (vcMeta) {
    const ts = new Date(img.timestamp || Date.now());
    vcMeta.textContent =
      ts.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) +
      ' · ' +
      ts.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  }
  if (vcCounter) vcCounter.textContent = `${viewerIdx + 1} / ${viewerList.length}`;

  vcPrev.classList.toggle('hide', viewerIdx === 0);
  vcNext.classList.toggle('hide', viewerIdx === viewerList.length - 1);
}

function goImage(dir) {
  const next = viewerIdx + dir;
  if (next < 0 || next >= viewerList.length) return;
  viewerIdx = next;
  resetZoom();
  loadImage();
}

/* ── Zoom helpers ────────────────────────────────────────────── */
function resetZoom() {
  Z = 1; PX = 0; PY = 0;
  if (vcImg) applyTransform(true);
  updateZoomUI();
}

function applyZoomStep(factor) {
  setZoomAt(Z * factor, 0, 0);
  applyTransform(true);
  updateZoomUI();
}

/** Zoom toward an offset from image centre (in pre-zoom image-space px). */
function setZoomAt(newZ, ox, oy) {
  newZ = Math.min(ZMAX, Math.max(ZMIN, newZ));
  const scale = newZ / Z;
  PX = (PX - ox) * scale + ox;
  PY = (PY - oy) * scale + oy;
  Z  = newZ;
  clampPan();
}

function clampPan() {
  if (Z <= 1) { PX = 0; PY = 0; return; }
  const rect = vcImg.getBoundingClientRect();
  const aw   = imgArea.clientWidth;
  const ah   = imgArea.clientHeight;
  const iw   = rect.width  / Z;
  const ih   = rect.height / Z;
  const maxX = Math.max(0, (iw * Z - aw) / 2);
  const maxY = Math.max(0, (ih * Z - ah) / 2);
  PX = Math.max(-maxX, Math.min(maxX, PX));
  PY = Math.max(-maxY, Math.min(maxY, PY));
}

function applyTransform(animated = false) {
  if (!vcImg) return;
  vcImg.style.transition = animated ? 'transform .28s var(--ease)' : 'none';
  vcImg.style.transform  = `translate(${PX}px, ${PY}px) scale(${Z})`;
}

function updateZoomUI() {
  if (!vcImg) return;
  const zoomed = Z > 1.04;
  imgArea.classList.toggle('zoomed', zoomed);
  if (vcReset) vcReset.classList.toggle('show', zoomed);
  if (vcBadge) {
    if (zoomed) { vcBadge.textContent = `${Math.round(Z * 100)}%`; vcBadge.classList.add('show'); }
    else          vcBadge.classList.remove('show');
  }
}

/* ── Touch handlers ──────────────────────────────────────────── */
function onTouchStart(e) {
  touchList = Array.from(e.touches);
  if (touchList.length === 1) {
    touchX0 = touchList[0].clientX;
    touchY0 = touchList[0].clientY;
    panX0   = PX; panY0 = PY;
    // Double-tap
    const now = Date.now();
    if (now - lastTap < 280) {
      if (Z > 1) resetZoom();
      else { setZoomAt(2.8, 0, 0); applyTransform(true); updateZoomUI(); }
      lastTap = 0;
    } else lastTap = now;
  }
  if (touchList.length === 2) {
    const [a, b]  = touchList;
    pinchDist0    = Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY);
    pinchZ0       = Z;
    pinchPX0      = PX;
    pinchPY0      = PY;
  }
}

function onTouchMove(e) {
  e.preventDefault();
  const tc = Array.from(e.touches);

  if (tc.length === 1 && touchList.length === 1) {
    const dx = tc[0].clientX - touchX0;
    const dy = tc[0].clientY - touchY0;
    if (Z > 1) {
      PX = panX0 + dx; PY = panY0 + dy;
      clampPan(); applyTransform(false);
    }
    // (swipe-to-navigate handled on touchend)
  }

  if (tc.length === 2) {
    const [a, b] = tc;
    const dist   = Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY);
    const scale  = dist / pinchDist0;
    const mx     = (a.clientX + b.clientX) / 2;
    const my     = (a.clientY + b.clientY) / 2;
    Z  = Math.min(ZMAX, Math.max(ZMIN, pinchZ0 * scale));
    PX = pinchPX0 + (mx - imgArea.clientWidth  / 2) * (1 - scale);
    PY = pinchPY0 + (my - imgArea.clientHeight / 2) * (1 - scale);
    clampPan(); applyTransform(false); updateZoomUI();
  }
}

function onTouchEnd(e) {
  const ch = Array.from(e.changedTouches);
  if (touchList.length === 1 && Z <= 1) {
    const dx = ch[0].clientX - touchX0;
    const dy = ch[0].clientY - touchY0;
    if (Math.abs(dx) > 55 && Math.abs(dy) < 55) goImage(dx < 0 ? 1 : -1);
  }
  touchList = Array.from(e.touches);
}
