// Release builds of the main webview (webguard.rs): the default context menu is suppressed, so it cannot offer
// "Open link in new window" or similar ways around the app's own URL checks. It stays for text: in a field (paste)
// and on a selection outside a link (copy). Tested by ui/menuguard.test.mjs.
document.addEventListener('contextmenu', (e) => {
  const t = e.target instanceof Element ? e.target : e.target && e.target.parentElement;
  if (t && t.closest('a[href], area[href]')) return e.preventDefault();
  if (t && t.closest('input, textarea, [contenteditable]:not([contenteditable="false"])')) return;
  if (String(window.getSelection() || '').trim()) return;
  e.preventDefault();
}, true);
