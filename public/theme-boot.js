// Runs synchronously before first paint so the saved theme is applied without
// a flash. Kept as an external classic script so the CSP can stay strict.
(function () {
  try {
    var stored = localStorage.getItem('civicsnap.theme');
    var system = window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
    var resolved = stored === 'light' || stored === 'dark' ? stored : system;
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.style.colorScheme = resolved;
  } catch (error) {
    /* localStorage can be blocked; the CSS default (light) still renders. */
  }
})();
