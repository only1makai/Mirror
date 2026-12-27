// Sounds and screen lock for the self-timer. In profile the user can't see the
// countdown, so they need to hear when to hold still and when to turn.

export type TimerCues = {
  tick: () => void;
  shutter: () => void;
  close: () => void;
};

// Must be called from a tap: iOS only lets a page make sound if the audio was
// started by one. Both parts are optional. Without them the timer still runs,
// with the number and the flash on screen.
export function openTimerCues(): TimerCues {
  let audio: AudioContext | null = null;
  try {
    audio = new AudioContext();
    audio.resume().catch(() => {});
  } catch {
    audio = null;
  }

  // Nobody touches the phone during the countdown, so it could dim or lock.
  let closed = false;
  let lock: WakeLockSentinel | null = null;
  navigator.wakeLock
    ?.request("screen")
    .then((l) => {
      if (closed) l.release().catch(() => {});
      else lock = l;
    })
    .catch(() => {});

  function beep(frequency: number, seconds: number) {
    if (!audio || audio.state !== "running") return;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    const end = audio.currentTime + seconds;
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.4, audio.currentTime);
    // Fading out avoids the click of a tone cut off mid-wave.
    volume.gain.exponentialRampToValueAtTime(0.001, end);
    tone.connect(volume).connect(audio.destination);
    tone.start();
    tone.stop(end);
  }

  return {
    tick: () => beep(660, 0.15),
    shutter: () => beep(1320, 0.5),
    close: () => {
      closed = true;
      lock?.release().catch(() => {});
      // Late enough for the last shutter tone to finish.
      setTimeout(() => audio?.close().catch(() => {}), 800);
    },
  };
}
