// Applies the stored theme and language before the first paint (no inline script, so CSP stays strict).
// Mirrors src/app/ui-store.ts: only 'ascend.theme' and 'ascend.lang' are ever read.
(function () {
  var html = document.documentElement;
  try {
    var theme = localStorage.getItem('ascend.theme');
    var lang = localStorage.getItem('ascend.lang');
    if (theme === 'light' || theme === 'dark') html.setAttribute('data-theme', theme);
    if (lang === 'en' || lang === 'ar') {
      html.setAttribute('lang', lang);
      html.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    }
  } catch (e) {
    // Storage unavailable: keep the Arabic, dark defaults from index.html.
  }
})();
