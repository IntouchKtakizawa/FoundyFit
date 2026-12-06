// Applies the saved theme before first paint so there is no flash of the wrong
// theme while IndexedDB loads. Settings mirror these keys into localStorage.
(function () {
  try {
    var t = localStorage.getItem('foundyfit:theme') || 'system';
    var dark = t === 'dark' || (t === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (dark) document.documentElement.classList.add('dark');
    var dt = localStorage.getItem('foundyfit:dashTheme');
    if (dt) document.documentElement.dataset.dash = dt;
    if (localStorage.getItem('foundyfit:motion') === 'reduced') document.documentElement.dataset.motion = 'reduced';
    var fs = localStorage.getItem('foundyfit:fontScale');
    if (fs) document.documentElement.style.fontSize = fs;
    if (localStorage.getItem('foundyfit:contrast') === 'high') document.documentElement.dataset.contrast = 'high';
  } catch (e) {}
})();
