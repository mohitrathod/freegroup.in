(() => {
  const root = document.documentElement;
  const button = document.querySelector('.game-fullscreen-toggle');
  const focusClass = 'game-view-active';
  let expanded = false;
  let scrollPosition = 0;

  function updateButton() {
    const active = Boolean(document.fullscreenElement) || expanded;
    const label = active ? 'Exit fullscreen' : 'Enter fullscreen';
    button.textContent = active ? '×' : '⛶';
    button.setAttribute('aria-label', label);
    button.title = label;
  }

  function setExpanded(active) {
    if (active) scrollPosition = window.scrollY;
    expanded = active;
    root.classList.toggle(focusClass, active);
    window.scrollTo(0, active ? 0 : scrollPosition);
    updateButton();
  }

  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (expanded) {
        setExpanded(false);
      } else if (document.fullscreenEnabled && root.requestFullscreen) {
        try {
          await root.requestFullscreen();
        } catch {
          setExpanded(true);
        }
      } else {
        setExpanded(true);
      }
    } finally {
      button.disabled = false;
      updateButton();
    }
  });

  document.addEventListener('fullscreenchange', () => {
    root.classList.toggle(focusClass, Boolean(document.fullscreenElement) || expanded);
    updateButton();
  });
})();
