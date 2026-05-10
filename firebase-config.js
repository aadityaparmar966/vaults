/* ============================================================
   js/firebase-config.js
   Firebase initialisation + all database helper functions.
   Import from this file in every page JS and every entry JS.
   ============================================================ */

import { initializeApp }
  from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js';
import {
  getDatabase, ref, push, set, remove, update,
  onValue, query, orderByChild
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
try {
  app = initializeApp(FIREBASE_CONFIG);
  db  = getDatabase(app);
} catch (e) {
  console.error('[firebase-config] Init failed:', e);
}

/* ── Path helpers (internal) ────────────────────────────────── */
const userPath  = seg => ref(db, `users/${USER_ID}/${seg}`);
const folderRef = ()  => userPath('folders');
const imageRef  = ()  => userPath('images');
const msgRef    = ()  => userPath('messages');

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
        reader.onload  = () => resolve(reader.result);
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
  const r = push(folderRef());
  await set(r, { name, createdAt: Date.now() });
  return r.key;
}

/** Delete a folder by key. */
export async function deleteFolder(id) {
  await remove(ref(db, `users/${USER_ID}/folders/${id}`));
}

/**
 * Listen (realtime) to all folders, ordered by creation time.
 * Calls cb(Array<{ id, name, createdAt }>).
 * Returns the unsubscribe function.
 */
export function listenFolders(cb) {
  const q = query(folderRef(), orderByChild('createdAt'));
  return onValue(q, snapshot => {
    const folders = [];
    snapshot.forEach(child => folders.push({ id: child.key, ...child.val() }));
    cb(folders);
  });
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
  onProgress && onProgress(5);
  const dataUrl = await compressImageFile(file);
  onProgress && onProgress(70);

  const r = push(imageRef());
  await set(r, {
    dataUrl,
    filename:  file.name,
    folderId:  folderId || null,
    timestamp: Date.now()
  });

  onProgress && onProgress(100);
  return r.key;
}

/** Delete an image by key. */
export async function deleteImage(id) {
  await remove(ref(db, `users/${USER_ID}/images/${id}`));
}

/** Move an image to a different folder (or null = no folder). */
export async function moveImageToFolder(imageId, folderId) {
  await update(ref(db, `users/${USER_ID}/images/${imageId}`), {
    folderId: folderId || null
  });
}

/**
 * Listen (realtime) to all images, newest first.
 * Calls cb(Array<{ id, dataUrl, filename, folderId, timestamp }>).
 * Returns the unsubscribe function.
 */
export function listenImages(cb) {
  const q = query(imageRef(), orderByChild('timestamp'));
  return onValue(q, snapshot => {
    const images = [];
    snapshot.forEach(child => images.push({ id: child.key, ...child.val() }));
    cb(images.reverse()); // newest first
  });
}

/* ──────────────────────────────────────────────────────────────
   MESSAGES
   ────────────────────────────────────────────────────────────── */

/** Save a message. Returns the new Firebase key. */
export async function addMessage(text) {
  const r = push(msgRef());
  await set(r, { text, timestamp: Date.now() });
  return r.key;
}

/** Delete a message by key. */
export async function deleteMessage(id) {
  await remove(ref(db, `users/${USER_ID}/messages/${id}`));
}

/**
 * Listen (realtime) to all messages, newest first.
 * Calls cb(Array<{ id, text, timestamp }>).
 * Returns the unsubscribe function.
 */
export function listenMessages(cb) {
  const q = query(msgRef(), orderByChild('timestamp'));
  return onValue(q, snapshot => {
    const messages = [];
    snapshot.forEach(child => messages.push({ id: child.key, ...child.val() }));
    cb(messages.reverse()); // newest first
  });
}
