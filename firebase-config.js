/* ============================================================
   js/firebase-config.js
   Firebase initialisation + all database helper functions.
   Import from this file in every page JS and every entry JS.
   ============================================================ */

import { initializeApp }
  from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js';
import {
  getDatabase, ref, push, set, remove, update,
  onValue, query, orderByChild, DatabaseReference
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js';

/* ── Config ─────────────────────────────────────────────────── */
const FIREBASE_CONFIG = {
  apiKey:            'AIzaSyD37JG1LXuH5zagfItaXC4ESVwjpN4TMx0',
  authDomain:        'thgradechemistrychp2.firebaseapp.com',
  databaseURL:       'https://thgradechemistrychp2-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId:         'thgradechemistrychp2',
  storageBucket:     'thgradechemistrychp2.firebasestorage.app',
  messagingSenderId: '672438889847',
  appId:             '1:672438889847:web:40469c9d9e55078f0dc572'
};

const USER_ID = 'private-user';

let app, db;
let isInitialized = false;

// Initialize Firebase
try {
  console.log('[firebase-config] Initializing Firebase...');
  app = initializeApp(FIREBASE_CONFIG);
  db  = getDatabase(app);
  isInitialized = true;
  console.log('[firebase-config] Firebase initialized successfully');
} catch (e) {
  console.error('[firebase-config] Firebase init failed:', e);
  isInitialized = false;
}

// Verify database connection
if (db) {
  const connectedRef = ref(db, '.info/connected');
  onValue(connectedRef, (snap) => {
    if (snap.val() === true) {
      console.log('[firebase-config] Connected to Firebase');
    } else {
      console.warn('[firebase-config] Disconnected from Firebase');
    }
  });
}

/* ── Path helpers (internal) ────────────────────────────────── */
const userPath  = seg => ref(db, `users/${USER_ID}/${seg}`);
const folderRef = ()  => userPath('folders');
const imageRef  = ()  => userPath('images');
const msgRef    = ()  => userPath('messages');

/* ── Helper: Ensure DB is ready ────────────────────────────── */
function ensureDB() {
  if (!isInitialized || !db) {
    throw new Error('Firebase not initialized');
  }
}

/* ──────────────────────────────────────────────────────────────
   IMAGE COMPRESSION
   Converts a File to a base64 data-URL, resizing if needed.
   Max 1600 px on the long edge, JPEG quality 0.84.
   ────────────────────────────────────────────────────────────── */
export function compressImageFile(file, maxPx = 1600, quality = 0.84) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width: w, height: h } = img;

      if (w <= maxPx && h <= maxPx) {
        // No resize needed — read directly
        const reader = new FileReader();
        reader.onload  = () => {
          console.log('[firebase-config] Image compressed (no resize needed)');
          resolve(reader.result);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
        return;
      }

      const ratio = Math.min(maxPx / w, maxPx / h);
      w = Math.round(w * ratio);
      h = Math.round(h * ratio);

      const canvas = document.createElement('canvas');
      canvas.width  = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      console.log(`[firebase-config] Image compressed to ${w}x${h}`);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = reject;
    img.src = url;
  });
}

/* ──────────────────────────────────────────────────────────────
   FOLDERS
   ────────────────────────────────────────────────────────────── */

/** Create a folder. Returns the new Firebase key. */
export async function addFolder(name) {
  try {
    ensureDB();
    console.log(`[firebase-config] Creating folder: ${name}`);
    const r = push(folderRef());
    await set(r, { name, createdAt: Date.now() });
    console.log(`[firebase-config] Folder created: ${r.key}`);
    return r.key;
  } catch (err) {
    console.error('[firebase-config] addFolder failed:', err);
    throw err;
  }
}

/** Delete a folder by key. */
export async function deleteFolder(id) {
  try {
    ensureDB();
    console.log(`[firebase-config] Deleting folder: ${id}`);
    await remove(ref(db, `users/${USER_ID}/folders/${id}`));
    console.log(`[firebase-config] Folder deleted: ${id}`);
  } catch (err) {
    console.error('[firebase-config] deleteFolder failed:', err);
    throw err;
  }
}

/**
 * Listen (realtime) to all folders, ordered by creation time.
 * Calls cb(Array<{ id, name, createdAt }>).
 * Returns the unsubscribe function.
 */
export function listenFolders(cb) {
  try {
    ensureDB();
    console.log('[firebase-config] Setting up folders listener...');
    const q = query(folderRef(), orderByChild('createdAt'));
    const unsub = onValue(q, snapshot => {
      const folders = [];
      snapshot.forEach(child => folders.push({ id: child.key, ...child.val() }));
      console.log(`[firebase-config] Folders updated: ${folders.length} items`);
      cb(folders);
    }, (err) => {
      console.error('[firebase-config] listenFolders error:', err);
    });
    return unsub;
  } catch (err) {
    console.error('[firebase-config] listenFolders setup failed:', err);
    cb([]);
    return () => {};
  }
}

/* ──────────────────────────────────────────────────────────────
   IMAGES
   Images are stored as base64 data-URLs inside the Realtime DB.
   No Firebase Storage needed → no CORS issues.
   ────────────────────────────────────────────────────────────── */

/**
 * Upload one image file.
 * @param {File}     file      - the File from <input type="file">
 * @param {string|null} folderId - optional folder key
 * @param {Function} onProgress - called with 0–100
 * Returns the new Firebase key.
 */
export async function addImage(file, folderId = null, onProgress) {
  try {
    ensureDB();
    onProgress && onProgress(5);
    console.log(`[firebase-config] Compressing image: ${file.name}`);
    const dataUrl = await compressImageFile(file);
    onProgress && onProgress(70);

    console.log(`[firebase-config] Uploading image: ${file.name}`);
    const r = push(imageRef());
    await set(r, {
      dataUrl,
      filename:  file.name,
      folderId:  folderId || null,
      timestamp: Date.now()
    });

    onProgress && onProgress(100);
    console.log(`[firebase-config] Image uploaded: ${r.key}`);
    return r.key;
  } catch (err) {
    console.error('[firebase-config] addImage failed:', err);
    throw err;
  }
}

/** Delete an image by key. */
export async function deleteImage(id) {
  try {
    ensureDB();
    console.log(`[firebase-config] Deleting image: ${id}`);
    await remove(ref(db, `users/${USER_ID}/images/${id}`));
    console.log(`[firebase-config] Image deleted: ${id}`);
  } catch (err) {
    console.error('[firebase-config] deleteImage failed:', err);
    throw err;
  }
}

/** Move an image to a different folder (or null = no folder). */
export async function moveImageToFolder(imageId, folderId) {
  try {
    ensureDB();
    console.log(`[firebase-config] Moving image ${imageId} to folder ${folderId || 'none'}`);
    await update(ref(db, `users/${USER_ID}/images/${imageId}`), {
      folderId: folderId || null
    });
    console.log(`[firebase-config] Image moved successfully`);
  } catch (err) {
    console.error('[firebase-config] moveImageToFolder failed:', err);
    throw err;
  }
}

/**
 * Listen (realtime) to all images, newest first.
 * Calls cb(Array<{ id, dataUrl, filename, folderId, timestamp }>).
 * Returns the unsubscribe function.
 */
export function listenImages(cb) {
  try {
    ensureDB();
    console.log('[firebase-config] Setting up images listener...');
    const q = query(imageRef(), orderByChild('timestamp'));
    const unsub = onValue(q, snapshot => {
      const images = [];
      snapshot.forEach(child => images.push({ id: child.key, ...child.val() }));
      console.log(`[firebase-config] Images updated: ${images.length} items`);
      cb(images.reverse()); // newest first
    }, (err) => {
      console.error('[firebase-config] listenImages error:', err);
    });
    return unsub;
  } catch (err) {
    console.error('[firebase-config] listenImages setup failed:', err);
    cb([]);
    return () => {};
  }
}

/* ──────────────────────────────────────────────────────────────
   MESSAGES
   ────────────────────────────────────────────────────────────── */

/** Save a message. Returns the new Firebase key. */
export async function addMessage(text) {
  try {
    ensureDB();
    console.log('[firebase-config] Saving message...');
    const r = push(msgRef());
    await set(r, { text, timestamp: Date.now() });
    console.log(`[firebase-config] Message saved: ${r.key}`);
    return r.key;
  } catch (err) {
    console.error('[firebase-config] addMessage failed:', err);
    throw err;
  }
}

/** Delete a message by key. */
export async function deleteMessage(id) {
  try {
    ensureDB();
    console.log(`[firebase-config] Deleting message: ${id}`);
    await remove(ref(db, `users/${USER_ID}/messages/${id}`));
    console.log(`[firebase-config] Message deleted: ${id}`);
  } catch (err) {
    console.error('[firebase-config] deleteMessage failed:', err);
    throw err;
  }
}

/**
 * Listen (realtime) to all messages, newest first.
 * Calls cb(Array<{ id, text, timestamp }>).
 * Returns the unsubscribe function.
 */
export function listenMessages(cb) {
  try {
    ensureDB();
    console.log('[firebase-config] Setting up messages listener...');
    const q = query(msgRef(), orderByChild('timestamp'));
    const unsub = onValue(q, snapshot => {
      const messages = [];
      snapshot.forEach(child => messages.push({ id: child.key, ...child.val() }));
      console.log(`[firebase-config] Messages updated: ${messages.length} items`);
      cb(messages.reverse()); // newest first
    }, (err) => {
      console.error('[firebase-config] listenMessages error:', err);
    });
    return unsub;
  } catch (err) {
    console.error('[firebase-config] listenMessages setup failed:', err);
    cb([]);
    return () => {};
  }
}

// Export initialization state for debugging
export function isFirebaseReady() {
  return isInitialized && db !== null;
}
