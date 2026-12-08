(() => {
  const get = id => document.getElementById(id);
  const form = get('timer-form');
  const minutes = get('minutes');
  const seconds = get('seconds');
  let state = 'ready';
  let remaining = 0;
  let deadline = 0;
  let refreshTimeout;
  let audio;
  const sound = createTimerSound();
  const media = navigator.mediaSession;
  function playTone(startup = false) {
    if (!window.AudioContext) return;
    audio ??= new AudioContext();
    if (audio.state !== 'running') audio.resume().catch(() => {});
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    const now = audio.currentTime;
    const length = startup ? 0.55 : 0.035;
    tone.frequency.value = startup ? 784 : 1000;
    if (startup) {
      tone.type = 'triangle';
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.48, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + length);
    } else {
      gain.gain.value = 0.08;
    }
    tone.connect(gain).connect(audio.destination);
    tone.start();
    tone.stop(now + length);
  }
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

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && state === 'running') tick();
    syncWakeLock();
  });

  function duration() {
    return ((minutes.valueAsNumber || 0) * 60 + (seconds.valueAsNumber || 0)) * 1000;
  }

  const gauge = get('gauge');
  const ctx = gauge.getContext('2d');
  const cx = 160, cy = 139, radius = 115;
  const radians = Math.PI / 180;

  function angle(minutes) {
    const m = Math.max(0, Math.min(60, minutes));
    return (135 + 270 * (m <= 15 ? m / 25 : 0.6 + (m - 15) / 112.5)) * radians;
  }

  function drawGauge(ms) {
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, 320, 265);
    const end = angle(ms / 60000);
    ctx.lineCap = 'round';
    function arc(to, color) {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = 16;
      ctx.arc(cx, cy, radius, angle(0), to);
      ctx.stroke();
    }
    arc(angle(60), '#fbe3e3');
    arc(end, '#e45757');
    for (let m = 0; m <= 60; m++) {
      const x = Math.cos(angle(m)), y = Math.sin(angle(m));
      const major = m % 5 === 0;
      const inner = major ? 94 : 99;
      ctx.beginPath();
      ctx.moveTo(cx + inner*x, cy + inner*y);
      ctx.lineTo(cx + 104*x, cy + 104*y);
      ctx.strokeStyle = major ? '#77716f' : '#cec9c7';
      ctx.lineWidth = major ? 1.4 : 1;
      ctx.stroke();
      if ([0, 5, 10, 15, 30, 45, 60].includes(m)) {
        ctx.fillStyle = '#655f5d';
        ctx.font = '11px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText(String(m), cx + 134*x, cy + 134*y + 4);
      }
    }
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + 89*Math.cos(end), cy + 89*Math.sin(end));
    ctx.strokeStyle = '#202020';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    for (const [size, color] of [[7, '#e45757'], [2.8, 'white']]) {
      ctx.beginPath();
      ctx.arc(cx, cy, size, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
  }

  function display(ms) {
    drawGauge(ms);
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
    clearTimeout(refreshTimeout);
    state = next;
    syncWakeLock();
    if (next === 'running') {
      window.addEventListener('beforeunload', warnBeforeLeaving);
    } else {
      window.removeEventListener('beforeunload', warnBeforeLeaving);
    }
    if (media) {
      media.playbackState = next === 'ready' ? 'none' : next === 'paused' ? 'paused' : 'playing';
      if (window.MediaMetadata) media.metadata = next === 'ready' ? null : new MediaMetadata({
        title: next === 'finished' ? 'Time is up!' : 'Kitchen Timer',
        artist: 'FreeGroup'
      });
    }
    minutes.disabled = seconds.disabled = next !== 'ready';
    get('minus').disabled = get('plus').disabled = minutes.disabled;
    get('exact').hidden = minutes.disabled;
    if (minutes.disabled) get('exact').open = false;
    get('reset').hidden = next === 'ready' || next === 'finished';
    get('toggle').textContent = button;
    get('timer-status').textContent = message;
  }

  function tick() {
    clearTimeout(refreshTimeout);
    remaining = deadline - Date.now();
    display(remaining);
    if (remaining <= 0) {
      update('finished', 'Stop alarm', 'Time is up!');
      if (sound.player.paused) ring();
    } else {
      const elapsed = Math.max(0, duration() - remaining);
      const untilNextMinute = 60000 - (elapsed % 60000);
      refreshTimeout = setTimeout(tick, Math.min(untilNextMinute, remaining));
    }
  }

  function ring() {
    sound.ring().catch(() => {
      if (state === 'finished') get('timer-status').textContent = 'Time is up! Sound unavailable.';
    });
  }

  sound.player.addEventListener('ended', () => {
    if (state === 'running') tick();
    if (state === 'finished') ring();
  });

  function pause() {
    if (state !== 'running') return;
    tick();
    if (state === 'running') {
      sound.player.pause();
      update('paused', 'Resume', 'Paused');
    }
  }

  function reset() {
    if (state !== 'ready') sound.stop();
    update('ready', 'Start', '');
    display(Math.max(60000, duration()));
  }

  function adjustMinute(delta) {
    minutes.value = Math.max(1, Math.min(60, (minutes.valueAsNumber || 0) + delta));
    if (minutes.valueAsNumber === 60) seconds.value = 0;
    reset();
  }
  get('minus').addEventListener('click', () => adjustMinute(-1));
  get('plus').addEventListener('click', () => adjustMinute(1));

  function selectOnDial(event) {
    const box = gauge.getBoundingClientRect();
    const x = (event.clientX - box.left) * 320 / box.width - cx;
    const y = (event.clientY - box.top) * 265 / box.height - cy;
    if (Math.hypot(x, y) < radius * 0.35) return;
    const degrees = (Math.atan2(y, x) / radians - 135 + 360) % 360;
    const fraction = degrees > 315 ? 0 : Math.min(1, degrees / 270);
    const selected = Math.max(1, Math.round(fraction <= 0.6 ? fraction * 25 : 15 + (fraction - 0.6) * 112.5));
    if (selected !== minutes.valueAsNumber) playTone();
    minutes.value = selected;
    seconds.value = 0;
    reset();
  }
  gauge.addEventListener('pointerdown', event => {
    if (minutes.disabled || !event.isPrimary) return;
    gauge.setPointerCapture(event.pointerId);
    selectOnDial(event);
  });
  gauge.addEventListener('pointermove', event => {
    if (!minutes.disabled && gauge.hasPointerCapture(event.pointerId)) selectOnDial(event);
  });
  try {
    const saved = Number(localStorage.getItem('kitchenTimerSeconds'));
    if (Number.isInteger(saved) && saved >= 60 && saved <= 3600) {
      minutes.value = Math.floor(saved / 60);
      seconds.value = saved % 60;
    }
  } catch { /* Storage may be disabled. */ }
  reset();
  form.addEventListener('input', reset);
  get('reset').addEventListener('click', reset);
  function start() {
    const freshStart = state !== 'paused';
    if (freshStart) {
      remaining = duration();
      if (!form.checkValidity() || remaining < 60000 || remaining > 3600000) {
        get('exact').open = true;
        get('timer-status').textContent = 'Choose a duration from 1 to 60 minutes.';
        form.reportValidity();
        return;
      }
    }
    if (freshStart) playTone(true);
    try { localStorage.setItem('kitchenTimerSeconds', String(duration() / 1000)); }
    catch { /* The timer also works without storage. */ }
    deadline = Date.now() + remaining;
    update('running', 'Pause', 'Ticking down');
    sound.start(remaining, duration() - remaining).catch(error => {
      if (state === 'running' && error.name !== 'AbortError') {
        get('timer-status').textContent = 'Ticking down · sound unavailable';
      }
    });
    tick();
  }
  form.noValidate = true;
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (state === 'running') pause();
    else if (state === 'finished') reset();
    else start();
  });
  if (media) {
    media.setActionHandler('pause', () => {
      if (state === 'finished') reset();
      else pause();
    });
    media.setActionHandler('play', () => { if (state === 'paused') start(); });
    media.setActionHandler('stop', reset);
  }
})();
