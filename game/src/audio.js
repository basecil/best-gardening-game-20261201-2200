// Tiny original synth: short WebAudio blips for plant, water, harvest, coin
// and the morning bell. No audio files, nothing loaded — created on the first
// user gesture, silent until then, and M mutes it.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freqFrom, freqTo, seconds, type, gainValue) {
    if (muted) return;
    const audio = ensure();
    if (!audio) return;
    try {
      const now = audio.currentTime;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(freqFrom, now);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), now + seconds);
      gain.gain.setValueAtTime(gainValue, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(now);
      oscillator.stop(now + seconds + 0.02);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    plant() {
      tone(300, 520, 0.12, 'sine', 0.12);
    },
    water() {
      tone(900, 320, 0.25, 'triangle', 0.08);
    },
    harvest() {
      tone(660, 660, 0.09, 'sine', 0.12);
      setTimeout(() => tone(990, 990, 0.12, 'sine', 0.12), 90);
    },
    coin() {
      tone(880, 1320, 0.16, 'sine', 0.12);
    },
    bell() {
      tone(520, 780, 0.3, 'sine', 0.1);
    },
  };
}
