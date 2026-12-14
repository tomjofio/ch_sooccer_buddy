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
