// Build a playable countdown track so its first alarm plays on the media
// timeline, even if the browser throttles JavaScript timers in the background.
function createTimerSound() {
  const rate = 22050;
  const melody = [1046.50, 1318.51, 1568, 1318.51, 1174.66, 1396.91, 1760, 1396.91];
  const notes = Math.floor(0.22 * rate);
  const stride = notes + Math.floor(0.03 * rate);
  const alarm = new Int16Array(melody.length * stride);
  melody.forEach((frequency, n) => {
    for (let i = 0; i < notes; i++) {
      const t = i / rate;
      const phase = 2 * Math.PI * frequency * t;
      const envelope = Math.min(1, t / 0.012) * Math.min(1, (0.22 - t) / 0.055);
      const wave = 0.55 * Math.sin(phase) + 0.24 * Math.sin(2 * phase) + 0.08 * Math.sin(3 * phase);
      alarm[n * stride + i] = 32767 * 0.72 * envelope * wave;
    }
  });

  function wav(parts, samples) {
    const header = new ArrayBuffer(44);
    const view = new DataView(header);
    const bytes = new Uint8Array(header);
    bytes.set(new TextEncoder().encode('RIFF'), 0);
    bytes.set(new TextEncoder().encode('WAVEfmt '), 8);
    bytes.set(new TextEncoder().encode('data'), 36);
    for (const [offset, value] of [[4, 36 + samples * 2], [16, 16], [24, rate], [28, rate * 2], [40, samples * 2]]) {
      view.setUint32(offset, value, true);
    }
    for (const [offset, value] of [[20, 1], [22, 1], [32, 2], [34, 16]]) {
      view.setUint16(offset, value, true);
    }
    return URL.createObjectURL(new Blob([header, ...parts], { type: 'audio/wav' }));
  }

  const tick = new Int16Array(rate);
  for (let i = 0; i < rate * 0.035; i++) {
    const t = i / rate;
    tick[i] = 10500 * Math.sin(2 * Math.PI * 1100 * t) * Math.exp(-160 * t);
  }
  const silentSecond = new Blob([new Int16Array(rate)]);
  const minute = new Blob([tick, ...Array(59).fill(silentSecond)]);
  const alarmUrl = wav([alarm], alarm.length);
  const player = new Audio();
  let track;
  function start(milliseconds, elapsed) {
    const samples = Math.round(milliseconds * rate / 1000);
    let bytesLeft = samples * 2;
    let offset = 2 * Math.round((elapsed % 60000) * rate / 1000);
    const parts = [];
    while (bytesLeft > 0) {
      const length = Math.min(bytesLeft, minute.size - offset);
      parts.push(minute.slice(offset, offset + length));
      bytesLeft -= length;
      offset = 0;
    }
    parts.push(alarm);
    stop();
    track = wav(parts, samples + alarm.length);
    player.src = track;
    return player.play();
  }
  function ring() {
    if (player.src !== alarmUrl) player.src = alarmUrl;
    player.loop = true;
    return player.play();
  }
  function stop() {
    player.pause();
    player.loop = false;
    player.removeAttribute('src');
    player.load();
    if (track) URL.revokeObjectURL(track);
    track = null;
  }
  return { player, start, ring, stop };
}
