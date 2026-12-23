// Runs before the page paints, so the saved light or dark choice never flashes.
try { const t = localStorage.getItem('spend-theme'); if (t) document.documentElement.dataset.theme = t; } catch (e) {}
