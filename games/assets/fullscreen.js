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

(() => {
  const button = document.querySelector('.game-share-toggle');
  if (!button) return;
  button.addEventListener('click', async () => {
    const description = document.querySelector('meta[name="description"]');
    const data = {
      title: document.title,
      text: description ? description.content : '',
      url: location.href,
    };
    try {
      if (navigator.share) {
        await navigator.share(data);
        return;
      }
      await navigator.clipboard.writeText(location.href);
      const previous = button.textContent;
      button.textContent = '✓';
      button.title = 'Link copied';
      setTimeout(() => {
        button.textContent = previous;
        button.title = 'Share this game';
      }, 1500);
    } catch {
      /* Share cancelled or unavailable. */
    }
  });
})();

// Play a soft chime once the game has finished loading and is ready to play.
(() => {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  let context;
  let played = false;

  function chime() {
    if (played || !context || context.state !== 'running') return;
    played = true;
    const now = context.currentTime;
    [[880, 0], [1318.5, 0.14]].forEach(([frequency, offset]) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      const start = now + offset;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.1, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.4);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.42);
    });
  }

  function attempt() {
    if (played) return;
    if (!context) context = new Audio();
    if (context.state === 'running') {
      chime();
      return;
    }
    context.resume().then(chime).catch(() => {});
  }

  function onReady() {
    attempt();
    const gesture = () => {
      attempt();
      window.removeEventListener('pointerdown', gesture);
      window.removeEventListener('keydown', gesture);
      window.removeEventListener('touchstart', gesture);
    };
    if (!played) {
      window.addEventListener('pointerdown', gesture, { once: true });
      window.addEventListener('keydown', gesture, { once: true });
      window.addEventListener('touchstart', gesture, { once: true });
    }
  }

  if (document.readyState === 'complete') onReady();
  else window.addEventListener('load', onReady, { once: true });
})();
