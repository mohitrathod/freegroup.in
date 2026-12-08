(() => {
  const get = id => document.getElementById(id);
  const form = get('timer-form');
  const minutes = get('minutes');
  const seconds = get('seconds');
  let state = 'ready';
  let remaining = 0;
  let deadline = 0;
  let interval;
  let audio;
  let wakeLockRequest;

  function syncWakeLock() {
    const keepAwake = state === 'running' && !document.hidden && Date.now() < deadline;
    if (!keepAwake) {
      wakeLockRequest?.then(lock => lock?.release()).catch(() => {});
      wakeLockRequest = undefined;
    } else if (!wakeLockRequest && navigator.wakeLock) {
      const request = navigator.wakeLock.request('screen').catch(() => null);
      wakeLockRequest = request;
      request.then(lock => {
        const clear = () => {
          if (wakeLockRequest === request) wakeLockRequest = undefined;
        };
        if (!lock || lock.released) clear();
        else lock.addEventListener('release', clear, { once: true });
      });
    }
  }

  document.addEventListener('visibilitychange', syncWakeLock);

  function duration() {
    return ((minutes.valueAsNumber || 0) * 60 + (seconds.valueAsNumber || 0)) * 1000;
  }

  function display(ms) {
    const total = Math.max(0, Math.ceil(ms / 1000));
    get('clock').textContent = [Math.floor(total / 60), total % 60]
      .map(number => String(number).padStart(2, '0')).join(':');
  }

  function warnBeforeLeaving(event) {
    if (Date.now() >= deadline) return;
    event.preventDefault();
    event.returnValue = true;
  }

  function update(next, button, message) {
    clearInterval(interval);
    state = next;
    syncWakeLock();
    if (next === 'running') {
      window.addEventListener('beforeunload', warnBeforeLeaving);
    } else {
      window.removeEventListener('beforeunload', warnBeforeLeaving);
    }
    minutes.disabled = seconds.disabled = next === 'running' || next === 'paused';
    get('toggle').textContent = button;
    get('timer-status').textContent = message;
  }

  function tick() {
    remaining = deadline - Date.now();
    display(remaining);
    if (remaining <= 0) {
      update('finished', 'Start again', 'Time is up!');
      if (audio?.state === 'running') {
        const tone = audio.createOscillator();
        const gain = audio.createGain();
        tone.connect(gain).connect(audio.destination);
        gain.gain.setValueAtTime(0.15, audio.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 1);
        tone.start();
        tone.stop(audio.currentTime + 1);
      }
    }
  }

  function reset() {
    update('ready', 'Start', 'Ready');
    display(duration());
  }

  form.addEventListener('input', reset);
  get('reset').addEventListener('click', reset);
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (state === 'running') {
      tick();
      if (state === 'running') update('paused', 'Resume', 'Paused');
      return;
    }
    if (state !== 'paused') remaining = duration();
    if (!remaining) {
      get('timer-status').textContent = 'Choose a duration greater than zero.';
      minutes.focus();
      return;
    }
    if (window.AudioContext) {
      audio ??= new AudioContext();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
    }
    deadline = Date.now() + remaining;
    update('running', 'Pause', 'Running');
    interval = setInterval(tick, 100);
    tick();
  });
})();
