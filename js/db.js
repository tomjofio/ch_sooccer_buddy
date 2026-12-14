/* SoccerBuddy – lokaler Speicher (localStorage, JSON). */
const SB = window.SB || {};

SB.store = {
  read(key, fallback) {
    try {
      const raw = localStorage.getItem('sb_' + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  },
  write(key, value) {
    localStorage.setItem('sb_' + key, JSON.stringify(value));
  },
  uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }
};

SB.medien = {
  _db: null,
  _oeffnen() {
    if (this._db) return Promise.resolve(this._db);
    return new Promise((resolve, reject) => {
      const anfrage = indexedDB.open('soccerbuddy-medien', 1);
      anfrage.onupgradeneeded = () => {
        anfrage.result.createObjectStore('bilder');
      };
      anfrage.onsuccess = () => {
        this._db = anfrage.result;
        resolve(this._db);
      };
      anfrage.onerror = () => reject(anfrage.error);
    });
  },
  speichern(schluessel, blob) {
    return this._oeffnen().then((d) => new Promise((resolve, reject) => {
      const tx = d.transaction('bilder', 'readwrite');
      tx.objectStore('bilder').put(blob, schluessel);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    }));
  },
  laden(schluessel) {
    return this._oeffnen().then((d) => new Promise((resolve) => {
      const anfrage = d.transaction('bilder').objectStore('bilder').get(schluessel);
      anfrage.onsuccess = () => resolve(anfrage.result || null);
      anfrage.onerror = () => resolve(null);
    })).catch(() => null);
  }
};

SB.download = function (filename, text, mime) {
  const blob = new Blob([text], { type: mime || 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = SB;
}
