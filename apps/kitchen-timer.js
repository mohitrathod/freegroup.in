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
    clearInterval(interval);
    state = next;
    syncWakeLock();
    if (next === 'running') {
      window.addEventListener('beforeunload', warnBeforeLeaving);
    } else {
      window.removeEventListener('beforeunload', warnBeforeLeaving);
    }
    minutes.disabled = seconds.disabled = next === 'running' || next === 'paused';
    get('minus').disabled = get('plus').disabled = minutes.disabled;
    get('exact').hidden = minutes.disabled;
    if (minutes.disabled) get('exact').open = false;
    get('reset').hidden = next === 'ready';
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
    update('ready', 'Start', '');
    display(duration());
  }

  function adjustMinute(delta) {
    minutes.value = Math.max(0, Math.min(999, (minutes.valueAsNumber || 0) + delta));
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
    minutes.value = Math.round(fraction <= 0.6 ? fraction * 25 : 15 + (fraction - 0.6) * 112.5);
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
  reset();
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
    update('running', 'Pause', 'Ticking down');
    interval = setInterval(tick, 100);
    tick();
  });
})();
