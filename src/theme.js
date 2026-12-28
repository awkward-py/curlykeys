// Runs in the head, before the page is drawn, so the chosen theme never flashes.
{
  const KEY = 'curlykeys-theme';
  const BAR_COLOURS = { dark: '#12130f', light: '#8fa5ef' };
  const root = document.documentElement;

  const show = (theme) => {
    root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = BAR_COLOURS[theme];
  };

  try {
    if (localStorage.getItem(KEY) === 'light') show('light');
  } catch {
    // Storage can be blocked. The page then stays dark.
  }

  document.addEventListener('click', (event) => {
    if (!event.target.closest('.theme-button')) return;
    const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    show(theme);
    try {
      localStorage.setItem(KEY, theme);
    } catch {
      // It still changes for this visit.
    }
  });
}
