// Pure Web Audio API Holiday Game-Show Sound Engine (Zero External Dependencies)
window.ChristmasSFX = (() => {
  let ctx = null;
  let enabled = true;
  const wrongBuzzer = new Audio(new URL('../Wrong Buzzer - Sound Effect.mp3', document.baseURI).href);
  const correctDing = new Audio(new URL('../Correct Ding - Sound effect (HD).mp3', document.baseURI).href);
  const duelMusic = new Audio(new URL('../Question Background Music.mp3', document.baseURI).href);
  const finalRoundSound = new Audio(new URL('../Final Round Sound Effects.mp3', document.baseURI).href);
  const wheelMusic = new Audio(new URL('../audio/kulakovka-game-show-618590.mp3', document.baseURI).href);
  wrongBuzzer.preload = 'auto';
  correctDing.preload = 'auto';
  duelMusic.preload = 'auto';
  finalRoundSound.preload = 'auto';
  wheelMusic.preload = 'auto';
  duelMusic.loop = true;
  duelMusic.volume = 0.28;
  wheelMusic.loop = true;
  wheelMusic.volume = 0;
  let playbackUnlocked = false;
  let duelMusicRequested = false;
  let wheelMusicRequested = false;
  let wheelMusicSpinning = false;
  let wheelMusicFadeFrame = null;

  duelMusic.addEventListener('ended', () => {
    if (!enabled || !duelMusicRequested) return;
    duelMusic.currentTime = 0;
    duelMusic.play().catch((error) => console.warn('Question music could not resume:', error));
  });

  function playDuelMusic() {
    stopWheelMusic();
    if (!enabled) return;
    duelMusicRequested = true;
    if (!duelMusic.paused) return;
    duelMusic.play().catch((error) => console.warn('Question music could not play:', error));
  }

  function stopDuelMusic() {
    duelMusicRequested = false;
    duelMusic.pause();
    duelMusic.currentTime = 0;
  }

  function fadeWheelMusic(targetVolume, duration = 500, onComplete = null) {
    if (wheelMusicFadeFrame !== null) cancelAnimationFrame(wheelMusicFadeFrame);
    wheelMusicFadeFrame = null;
    const startVolume = wheelMusic.volume;
    const startTime = performance.now();
    const step = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = progress * progress * (3 - 2 * progress);
      wheelMusic.volume = startVolume + (targetVolume - startVolume) * eased;
      if (progress < 1) {
        wheelMusicFadeFrame = requestAnimationFrame(step);
      } else {
        wheelMusicFadeFrame = null;
        onComplete?.();
      }
    };
    if (duration <= 0) {
      wheelMusic.volume = targetVolume;
      onComplete?.();
    } else {
      wheelMusicFadeFrame = requestAnimationFrame(step);
    }
  }

  function playWheelMusic() {
    wheelMusicRequested = true;
    if (!enabled) return;
    if (wheelMusic.paused) wheelMusic.play().catch(() => {});
    fadeWheelMusic(wheelMusicSpinning ? 0.055 : 0.18);
  }

  function setWheelMusicSpinning(spinning) {
    wheelMusicSpinning = Boolean(spinning);
    if (!wheelMusicRequested) {
      playWheelMusic();
      return;
    }
    if (!enabled) return;
    if (wheelMusic.paused) wheelMusic.play().catch(() => {});
    fadeWheelMusic(wheelMusicSpinning ? 0.055 : 0.18, 420);
  }

  function stopWheelMusic() {
    wheelMusicRequested = false;
    if (!enabled) {
      if (wheelMusicFadeFrame !== null) cancelAnimationFrame(wheelMusicFadeFrame);
      wheelMusicFadeFrame = null;
      wheelMusic.pause();
      wheelMusic.currentTime = 0;
      wheelMusic.volume = 0;
      return;
    }
    fadeWheelMusic(0, 450, () => {
      if (wheelMusicRequested) return;
      wheelMusic.pause();
      wheelMusic.currentTime = 0;
    });
  }

  function unlockPlayback() {
    if (playbackUnlocked) return;
    playbackUnlocked = true;
    [wrongBuzzer, correctDing, duelMusic, finalRoundSound, wheelMusic].forEach((audio) => {
      audio.muted = true;
      audio.play().then(() => {
        if ((audio === duelMusic && duelMusicRequested || audio === wheelMusic && wheelMusicRequested) && enabled) {
          audio.muted = false;
          if (audio === wheelMusic) fadeWheelMusic(wheelMusicSpinning ? 0.055 : 0.18);
          return;
        }
        audio.pause();
        audio.currentTime = 0;
        audio.muted = false;
      }).catch(() => {
        audio.muted = false;
        playbackUnlocked = false;
      });
    });
  }

  function playAudio(audio) {
    if (!enabled) return;
    audio.pause();
    audio.currentTime = 0;
    audio.play().catch((error) => console.warn('Game sound could not play:', error));
  }


  function ensureCtx() {
    if (!enabled) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type = 'sine', volume = 0.14, delay = 0, slideTo = null) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    setEnabled(val) {
      enabled = Boolean(val);
      if (enabled && duelMusicRequested) playDuelMusic();
      if (enabled && wheelMusicRequested) playWheelMusic();
      if (!enabled) {
        duelMusic.pause();
        if (wheelMusicFadeFrame !== null) cancelAnimationFrame(wheelMusicFadeFrame);
        wheelMusicFadeFrame = null;
        wheelMusic.pause();
      }
    },
    isEnabled() {
      return enabled;
    },
    unlockPlayback,
    playDuelMusic,
    stopDuelMusic,
    playWheelMusic,
    setWheelMusicSpinning,
    stopWheelMusic,
    playTick(pitchBoost = 0) {
      // Crisp peg click for roulette wheel
      tone(680 + pitchBoost * 180, 0.045, 'triangle', 0.11, 0, 280);
    },
    playChime() {
      // Sleigh-bell inspired warm sparkle
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => tone(f, 0.36, 'sine', 0.09, i * 0.055));
    },
    playFanfare() {
      // Triumphant holiday chord arpeggio
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((f, i) => tone(f, 0.48, 'triangle', 0.11, i * 0.07));
      tone(1046.5, 0.7, 'sine', 0.12, 0.38);
    },
    playChampionSuspense() {
      tone(58, 0.48, 'sine', 0.16, 0, 38);
      tone(72, 0.42, 'sine', 0.13, 0.34, 46);
      tone(64, 0.55, 'triangle', 0.1, 0.72, 196);
    },
    playChampionKeep() {
      [659.25, 783.99, 1046.5].forEach((frequency, index) =>
        tone(frequency, 0.5, 'sine', 0.085, index * 0.13)
      );
    },
    playChampionWin() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((frequency, index) =>
        tone(frequency, 0.58, 'triangle', 0.13, index * 0.09)
      );
      tone(1046.5, 0.9, 'sine', 0.12, 0.55);
    },
    playChampionLose() {
      [392, 349.23, 311.13, 261.63].forEach((frequency, index) =>
        tone(frequency, 0.52, 'triangle', 0.11, index * 0.3, frequency * 0.82)
      );
    },
    playBuzz(team) {
      unlockPlayback();
      const base = team === 'A' ? 440 : 587.33;
      tone(base, 0.18, 'sawtooth', 0.08, 0, base * 1.25);
    },
    playWrong() {
      playAudio(wrongBuzzer);
    },
    playTimeout() {
      playAudio(wrongBuzzer);
    },
    playCorrect() {
      playAudio(correctDing);
    },
    playTimerBeep(timeLeft = 5) {
      // Short clock tick that grows louder and sharper as the deadline approaches.
      const urgency = Math.max(0, Math.min(1, (5 - timeLeft) / 4));
      const volume = 0.045 + urgency * 0.19;
      tone(1180 + urgency * 320, 0.055, 'square', volume, 0, 1750 + urgency * 250);
      tone(620 + urgency * 180, 0.045, 'triangle', volume * 0.42, 0.008);
    },
    playCoinWin() {
      tone(987.77, 0.14, 'sine', 0.11, 0);
      tone(1318.51, 0.35, 'sine', 0.13, 0.09);
      tone(1567.98, 0.45, 'triangle', 0.1, 0.18);
    },
    playWhoosh(volume = 0.15) {
      const c = ensureCtx();
      if (!c) return;
      const len = Math.floor(c.sampleRate * 0.3);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = Math.sin((i / len) * Math.PI);
        data[i] = (Math.random() * 2 - 1) * env;
      }
      const src = c.createBufferSource();
      src.buffer = buf;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(280, c.currentTime);
      filter.frequency.exponentialRampToValueAtTime(1900, c.currentTime + 0.26);
      filter.Q.setValueAtTime(1.4, c.currentTime);
      const gain = c.createGain();
      gain.gain.setValueAtTime(Math.max(0, Math.min(0.15, volume)), c.currentTime);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);
      src.start();
    },
    playNameLand() {
      const c = ensureCtx();
      if (!c) return;
      const now = c.currentTime;
      const length = Math.floor(c.sampleRate * 0.2);
      const buffer = c.createBuffer(1, length, c.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        const progress = i / length;
        samples[i] = (Math.random() * 2 - 1) * Math.pow(1 - progress, 2);
      }
      const source = c.createBufferSource();
      const filter = c.createBiquadFilter();
      const gain = c.createGain();
      source.buffer = buffer;
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1600, now);
      filter.frequency.exponentialRampToValueAtTime(380, now + 0.18);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.065, now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);
      source.start(now);
      tone(523.25, 0.13, 'triangle', 0.105, 0.1, 783.99);
      tone(1046.5, 0.18, 'sine', 0.055, 0.12, 1318.51);
    },
    playTransitionRiser() {
      tone(220, 0.34, 'sawtooth', 0.035, 0, 660);
      tone(330, 0.28, 'triangle', 0.045, 0.08, 880);
    },
    playCategoryStamp() {
      tone(196, 0.22, 'sine', 0.16, 0, 82);
      tone(587.33, 0.12, 'triangle', 0.075, 0.035);
    },
    playQuestionZoom() {
      tone(440, 0.2, 'triangle', 0.08, 0, 110);
      tone(880, 0.16, 'sine', 0.05, 0.09, 220);
    },
    playVsCrackle() {
      const c = ensureCtx();
      if (!c) return;
      tone(1180 + Math.random() * 650, 0.035, 'square', 0.025, 0);
      tone(1650 + Math.random() * 700, 0.025, 'triangle', 0.018, 0.045);
    },
    playClashImpact() {
      // Smooth Tekken-style clash impact + warm sub-bass punch + crisp electric sparkle wisps
      const c = ensureCtx();
      if (c) {
        const now = c.currentTime;

        // 1. Velvety impact body (smooth low-mid noise swell + warm decay, no harsh static)
        const bodyLen = Math.floor(c.sampleRate * 0.65);
        const bodyBuf = c.createBuffer(1, bodyLen, c.sampleRate);
        const bData = bodyBuf.getChannelData(0);
        let lp = 0;
        for (let i = 0; i < bodyLen; i++) {
          const sec = i / c.sampleRate;
          const white = Math.random() * 2 - 1;
          lp = (lp + 0.14 * white) / 1.14;
          const env = Math.exp(-sec / 0.18);
          bData[i] = lp * env * 1.4;
        }
        const bodySrc = c.createBufferSource();
        bodySrc.buffer = bodyBuf;
        const bodyFilter = c.createBiquadFilter();
        bodyFilter.type = 'lowpass';
        bodyFilter.frequency.setValueAtTime(1600, now);
        bodyFilter.frequency.exponentialRampToValueAtTime(140, now + 0.55);
        const bodyGain = c.createGain();
        bodyGain.gain.setValueAtTime(0.32, now);
        bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
        bodySrc.connect(bodyFilter);
        bodyFilter.connect(bodyGain);
        bodyGain.connect(c.destination);
        bodySrc.start(now);

        // 2. Subtle crisp electric arc wisps ("a bit of electricity", smooth & controlled)
        [0.01, 0.085, 0.175].forEach((offset, idx) => {
          const zapLen = Math.floor(c.sampleRate * 0.055);
          const zapBuf = c.createBuffer(1, zapLen, c.sampleRate);
          const zData = zapBuf.getChannelData(0);
          for (let i = 0; i < zapLen; i++) {
            const sec = i / c.sampleRate;
            const env = Math.sin((i / zapLen) * Math.PI) * Math.exp(-sec / 0.025);
            zData[i] = (Math.random() * 2 - 1) * env;
          }
          const zapSrc = c.createBufferSource();
          zapSrc.buffer = zapBuf;
          const bp = c.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(3600 + idx * 450, now + offset);
          bp.Q.setValueAtTime(3.2, now + offset);
          const zGain = c.createGain();
          zGain.gain.setValueAtTime(0.11 - idx * 0.022, now + offset);
          zGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.052);
          zapSrc.connect(bp);
          bp.connect(zGain);
          zGain.connect(c.destination);
          zapSrc.start(now + offset);
        });
      }

      // 3. Clean, heavy Tekken sub-bass punch + glassy metallic clash resonance
      tone(128, 0.58, 'sine', 0.34, 0, 34);
      tone(180, 0.32, 'triangle', 0.16, 0, 52);
      tone(587.33, 0.52, 'triangle', 0.09, 0.005, 578);
      tone(880, 0.65, 'sine', 0.11, 0.008, 868);
      tone(1318.5, 0.72, 'sine', 0.085, 0.012, 1304);
      tone(1760, 0.54, 'triangle', 0.055, 0.016, 1740);
    },
    playDefeatBoom() {
      const c = ensureCtx();
      if (!c) return;
      const now = c.currentTime;
      const duration = 0.82;
      const length = Math.floor(c.sampleRate * duration);
      const buffer = c.createBuffer(1, length, c.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        const t = i / c.sampleRate;
        data[i] = (Math.random() * 2 - 1) * Math.exp(-t * 8.5);
      }
      const source = c.createBufferSource();
      const filter = c.createBiquadFilter();
      const gain = c.createGain();
      source.buffer = buffer;
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, now);
      filter.frequency.exponentialRampToValueAtTime(72, now + duration);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);
      source.start(now);
      tone(54, 0.9, 'sine', 0.24, 0, 28);
      tone(86, 0.48, 'triangle', 0.1, 0.015, 38);
    },
    playCoinClink(step = 0, total = 22) {
      const pitch = Math.pow(2, Math.min(24, Math.max(0, step)) / 24);
      const volume = total > 12 ? 0.62 : 0.82;
      tone(1180 * pitch, 0.12, 'triangle', 0.075 * volume, 0, 980 * pitch);
      tone(1840 * pitch, 0.095, 'sine', 0.045 * volume, 0.008, 1550 * pitch);
      tone(620 * pitch, 0.16, 'sine', 0.04 * volume, 0.014, 740 * pitch);
    },
    playCoinBank() {
      tone(784, 0.36, 'sine', 0.085, 0, 1175);
      tone(1175, 0.42, 'triangle', 0.07, 0.045, 1568);
      tone(1568, 0.52, 'sine', 0.06, 0.09, 2093);
      tone(523, 0.34, 'sine', 0.055, 0.015, 784);
    },
    playWheelCrack() {
      const c = ensureCtx();
      if (!c) return;
      const now = c.currentTime;
      const snap = (delay, frequency) => {
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(frequency, now + delay);
        osc.frequency.exponentialRampToValueAtTime(Math.max(45, frequency * 0.42), now + delay + 0.13);
        gain.gain.setValueAtTime(0.0001, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.12, now + delay + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.15);
        osc.connect(gain);
        gain.connect(c.destination);
        osc.start(now + delay);
        osc.stop(now + delay + 0.16);
      };
      snap(0, 520);
      snap(0.11, 360);
      snap(0.24, 680);
      tone(82, 0.34, 'sine', 0.12, 0, 46);
    },
    playWheelShatter() {
      const c = ensureCtx();
      if (!c) return;
      const now = c.currentTime;
      const length = Math.floor(c.sampleRate * 0.72);
      const buffer = c.createBuffer(1, length, c.sampleRate);
      const data = buffer.getChannelData(0);
      let low = 0;
      for (let i = 0; i < length; i += 1) {
        const t = i / length;
        const white = Math.random() * 2 - 1;
        low = (low + 0.17 * white) / 1.17;
        data[i] = (white * Math.exp(-t * 12) * 0.58) + (low * Math.exp(-t * 4) * 0.72);
      }
      const source = c.createBufferSource();
      const filter = c.createBiquadFilter();
      const gain = c.createGain();
      source.buffer = buffer;
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, now);
      filter.frequency.exponentialRampToValueAtTime(180, now + 0.65);
      gain.gain.setValueAtTime(0.34, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);
      source.start(now);
      tone(58, 0.64, 'sine', 0.25, 0, 36);
      tone(1480, 0.13, 'triangle', 0.055, 0.015, 420);
    },
    playFinalWindup() {
      const c = ensureCtx();
      if (!c) return;
      const now = c.currentTime;
      const duration = 0.82;
      const length = Math.floor(c.sampleRate * duration);
      const buffer = c.createBuffer(1, length, c.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        const progress = i / length;
        data[i] = (Math.random() * 2 - 1) * progress * 0.55;
      }
      const source = c.createBufferSource();
      const filter = c.createBiquadFilter();
      const gain = c.createGain();
      source.buffer = buffer;
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(95, now);
      filter.frequency.exponentialRampToValueAtTime(520, now + 0.68);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.2, now + 0.72);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);
      source.start(now);
      tone(45, duration, 'sine', 0.22, 0, 72);
    },
    playFinalAnnouncer() {
      playAudio(finalRoundSound);
    }
  };
})();
