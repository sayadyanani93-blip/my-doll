import { SavedLook, isValidSavedList } from '../data/dollCatalog';

export const STORAGE_KEY = 'iamadoll-v1';
const DB_NAME = 'iamadoll';
const STORE_NAME = 'png';

export function canUseLocalStorage(): boolean {
  try {
    const testKey = `${STORAGE_KEY}__test`;
    localStorage.setItem(testKey, '1');
    localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

export function readSavedLooks(): SavedLook[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return isValidSavedList(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeSavedLooks(list: SavedLook[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

function openPngDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadAllPngLayers(): Promise<Record<string, string>> {
  const db = await openPngDb();
  return new Promise((resolve) => {
    const map: Record<string, string> = {};
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (cursor) {
        if (typeof cursor.key === 'string' && typeof cursor.value === 'string') {
          map[cursor.key] = cursor.value;
        }
        cursor.continue();
      } else {
        resolve(map);
      }
    };
    req.onerror = () => resolve(map);
  });
}

export async function putPngLayer(key: string, dataUrl: string): Promise<void> {
  const db = await openPngDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(dataUrl, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearPngLayers(): Promise<void> {
  const db = await openPngDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function getImageDimensions(file: File): Promise<string> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const dims = `${img.width}x${img.height}`;
      URL.revokeObjectURL(url);
      resolve(dims);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve('');
    };
    img.src = url;
  });
}

const GLB_DB_NAME = 'iamadoll-glb';
const GLB_STORE_NAME = 'glb';

function openGlbDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(GLB_DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(GLB_STORE_NAME)) {
        req.result.createObjectStore(GLB_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadAllGlbAssets(): Promise<Record<string, string>> {
  const db = await openGlbDb();
  return new Promise((resolve) => {
    const map: Record<string, string> = {};
    const tx = db.transaction(GLB_STORE_NAME, 'readonly');
    const req = tx.objectStore(GLB_STORE_NAME).openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (cursor) {
        if (typeof cursor.key === 'string' && typeof cursor.value === 'string') {
          map[cursor.key] = cursor.value;
        }
        cursor.continue();
      } else {
        resolve(map);
      }
    };
    req.onerror = () => resolve(map);
  });
}

export async function putGlbAsset(key: string, dataUrl: string): Promise<void> {
  const db = await openGlbDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(GLB_STORE_NAME, 'readwrite');
    tx.objectStore(GLB_STORE_NAME).put(dataUrl, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearGlbAssets(): Promise<void> {
  const db = await openGlbDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(GLB_STORE_NAME, 'readwrite');
    tx.objectStore(GLB_STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function downloadSvgAsPng(svgEl: SVGSVGElement, fileName = 'i-am-a-doll.png') {
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');

  // Embed shared gradient defs so exported PNG preserves full shading
  const sharedDefs = document.getElementById('doll-shared-defs');
  if (sharedDefs && !clone.querySelector('defs#doll-exported-defs')) {
    const defsClone = sharedDefs.cloneNode(true) as SVGDefsElement;
    defsClone.setAttribute('id', 'doll-exported-defs');
    clone.insertBefore(defsClone, clone.firstChild);
  }

  const width = 900;
  const height = 1500;
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));

  const svgStr = new XMLSerializer().serializeToString(clone);
  const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('SVG render failed'));
      i.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, width, height);

    const pngUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
}
