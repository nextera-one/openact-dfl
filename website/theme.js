(() => {
  const button = document.getElementById('theme');
  if (!button) return;
  const key = 'dfl-color-theme';
  const preferred = () => matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  let theme = preferred();
  try { const saved = localStorage.getItem(key); if (saved === 'light' || saved === 'dark') theme = saved; } catch { /* Storage is optional. */ }
  function render() {
    document.documentElement.dataset.theme = theme;
    button.textContent = theme === 'dark' ? 'Light theme' : 'Dark theme';
    button.setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`);
  }
  render();
  button.hidden = false;
  button.addEventListener('click', () => {
    theme = theme === 'dark' ? 'light' : 'dark';
    render();
    try { localStorage.setItem(key, theme); } catch { /* Storage is optional. */ }
  });
})();
