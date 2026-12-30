// Applies the saved theme before first paint. Kept as an external file so the CSP needs no 'unsafe-inline'.
(function () {
  var theme = 'dark';
  try {
    if (window.localStorage.getItem('ztp-theme') === 'light') theme = 'light';
  } catch (_e) {
    // Storage unavailable: keep the dark default.
  }
  var root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;
})();
