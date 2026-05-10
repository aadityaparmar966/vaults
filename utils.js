/* ============================================================
   js/utils.js
   Shared utility functions used across all modules.
   ============================================================ */

/**
 * Show a brief toast notification.
 * @param {string} message
 */
export function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove('show'), 3000);
}

/**
 * Show a screen by id with a fade-in after an optional delay.
 * Fades out all other .screen elements first.
 * @param {string} screenId
 * @param {number} delay  ms before the target screen becomes active
 */
export function showScreen(screenId, delay = 0) {
  document.querySelectorAll('.screen').forEach(s => {
    s.classList.remove('active');
    s.classList.add('exiting');
    setTimeout(() => s.classList.remove('exiting'), 800);
  });
  setTimeout(() => {
    const target = document.getElementById(screenId);
    if (target) target.classList.add('active');
  }, delay);
}
