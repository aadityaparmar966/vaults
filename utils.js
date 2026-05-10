/* ============================================================
   js/utils.js
   Shared utilities: screen transitions, toast notifications.
   ============================================================ */

export function showScreen(screenId, delay = 0) {
  console.log(`[utils.js] Showing screen: ${screenId} (delay: ${delay}ms)`);
  
  setTimeout(() => {
    // Hide all screens
    document.querySelectorAll('.screen').forEach(s => {
      s.classList.add('exiting');
      s.classList.remove('active');
    });

    // Show target screen
    setTimeout(() => {
      const target = document.getElementById(screenId);
      if (target) {
        target.classList.remove('exiting');
        target.classList.add('active');
        console.log(`[utils.js] Screen shown: ${screenId}`);
      } else {
        console.error(`[utils.js] Screen not found: ${screenId}`);
      }
    }, 10);
  }, delay);
}

export function showToast(message, duration = 3500) {
  const el = document.getElementById('toast');
  if (!el) return;
  
  console.log(`[utils.js] Toast: ${message}`);
  el.textContent = message;
  el.classList.add('show');
  
  setTimeout(() => {
    el.classList.remove('show');
  }, duration);
}
