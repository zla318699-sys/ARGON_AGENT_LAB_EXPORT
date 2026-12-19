// Fixture for no-web-storage-tokens: Web Storage holds only the theme and the language.
declare const token: string;
declare const theme: string;
declare const language: string;
const THEME_KEY = 'ascend.theme';

// ruleid: no-web-storage-tokens
sessionStorage.setItem('session', token);
// ruleid: no-web-storage-tokens
window.sessionStorage.getItem('session');
// ruleid: no-web-storage-tokens
localStorage.setItem('auth_token', token);
// ruleid: no-web-storage-tokens
window.localStorage.setItem('csrf', token);
// ruleid: no-web-storage-tokens
localStorage['token'] = token;
// ruleid: no-web-storage-tokens
localStorage.token = token;
// ok: no-web-storage-tokens
localStorage.setItem('ascend.theme', theme);
// ok: no-web-storage-tokens
localStorage.setItem("ascend.lang", language);
// ok: no-web-storage-tokens
localStorage.setItem(THEME_KEY, theme);
// ok: no-web-storage-tokens
localStorage.getItem('ascend.lang');
