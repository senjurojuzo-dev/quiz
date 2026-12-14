// High-DPI Precision Studio Roulette Wheel with Glass Specular Sheen & Peg Physics
window.ChristmasRoulette = class ChristmasRoulette {
  constructor(options) {
    this.canvas = options.canvas;
    this.ctx = this.canvas.getContext('2d');
    this.flapperEl = options.flapperEl;
    this.bulbsContainer = options.bulbsContainer;
    this.podEl = options.podEl;
    this.direction = options.direction || 1;
    this.palette = options.palette || ['#8e1628', '#151c19', '#b37c24', '#630e1b', '#1d2823'];
    this.onTick = options.onTick || (() => {});
    this.onComplete = options.onComplete || (() => {});

    this.items = [];
    this.rotation = -Math.PI / 2;
    this.isSpinning = false;
    this.rafId = null;
    this.idleSpinRafId = null;
    this.idleSpinLastTime = null;
    this.bulbTimer = null;
    this.bulbPhase = 0;
    this.wheelLayer = null;
    this.wheelLayerCtx = null;
    this.pointerColorIndex = -1;
    this.highlightOverlay = null;
    this.highlightIndex = null;
    this.highlightMode = 'winner';

    this.setupHighDpi();
    this.buildMarqueeBulbs(24);
    this.startBulbChase(false);
  }

  setupHighDpi() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    const size = 460;
    this.size = size;
    this.canvas.width = size * this.dpr;
    this.canvas.height = size * this.dpr;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.wheelLayer = document.createElement('canvas');
    this.wheelLayer.width = this.canvas.width;
    this.wheelLayer.height = this.canvas.height;
    this.wheelLayerCtx = this.wheelLayer.getContext('2d');
    this.wheelLayerCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  buildMarqueeBulbs(count) {
    this.bulbsContainer.innerHTML = '';
    this.bulbs = [];
    for (let i = 0; i < count; i++) {
      const bulb = document.createElement('span');
      bulb.className = 'rim-bulb';
      const angle = (i / count) * Math.PI * 2;
      const radiusPct = 47.9;
      const x = 50 + Math.cos(angle) * radiusPct;
      const y = 50 + Math.sin(angle) * radiusPct;
      bulb.style.left = `${x}%`;
      bulb.style.top = `${y}%`;
      bulb.style.margin = '-2.5px 0 0 -2.5px';
      this.bulbsContainer.appendChild(bulb);
      this.bulbs.push(bulb);
    }
  }

  startBulbChase(fast = false) {
    if (this.bulbTimer) clearInterval(this.bulbTimer);
    const interval = fast ? 55 : 240;
    this.bulbTimer = setInterval(() => {
      this.bulbPhase = (this.bulbPhase + 1) % 4;
      this.bulbs.forEach((b, idx) => {
        b.classList.toggle('is-lit', idx % 4 === this.bulbPhase);
      });
    }, interval);
  }

  setItems(items) {
    this.setWinnerHighlight(null);
    this.items = items.length ? [...items] : ['Empty Lot'];
    this.renderWheelLayer();
    this.ctx.clearRect(0, 0, this.size, this.size);
    this.ctx.drawImage(this.wheelLayer, 0, 0, this.size, this.size);
    this.draw();
  }

  setIdleSpin(enabled) {
    if (!enabled || this.isSpinning || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (this.idleSpinRafId !== null) cancelAnimationFrame(this.idleSpinRafId);
      this.idleSpinRafId = null;
      this.idleSpinLastTime = null;
      return;
    }
    if (this.idleSpinRafId !== null) return;

    const idleSpeed = 0.14; // radians per second: a gentle, continuous turn
    const step = (now) => {
      if (this.isSpinning) {
        this.idleSpinRafId = null;
        this.idleSpinLastTime = null;
        return;
      }
      if (this.idleSpinLastTime !== null) {
        const elapsed = Math.min((now - this.idleSpinLastTime) / 1000, 0.05);
        this.rotation += this.direction * idleSpeed * elapsed;
        this.draw();
      }
      this.idleSpinLastTime = now;
      this.idleSpinRafId = requestAnimationFrame(step);
    };
    this.idleSpinRafId = requestAnimationFrame(step);
  }

  getActiveIndex(rot = this.rotation) {
    const n = this.items.length;
    if (!n) return 0;
    const slice = (Math.PI * 2) / n;
    const pointerAngle = -Math.PI / 2;
    const rel = (((pointerAngle - rot) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    return Math.floor(rel / slice) % n;
  }

  getLabelPosition(index) {
    const count = Math.max(1, this.items.length);
    const slice = (Math.PI * 2) / count;
    const angle = ((index + 0.5) * slice) + this.rotation;
    const labelRadius = (this.size / 2 - 34) - 22;
    const scale = (this.canvas.offsetWidth || this.size) / this.size;
    const rect = this.canvas.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const label = this.truncateName(this.items[index] || '', count > 9 ? 11 : 14);
    const fontSize = count > 20 ? 14 : count > 10 ? 17 : count > 7 ? 19 : 21;
    this.wheelLayerCtx.save();
    this.wheelLayerCtx.font = `800 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
    const labelWidth = this.wheelLayerCtx.measureText(label).width * scale;
    this.wheelLayerCtx.restore();
    const radialX = Math.cos(angle);
    const radialY = Math.sin(angle);
    const anchorX = centerX + radialX * labelRadius * scale;
    const anchorY = centerY + radialY * labelRadius * scale;
    return {
      x: anchorX - radialX * labelWidth / 2,
      y: anchorY - radialY * labelWidth / 2,
      angle,
      fontSize: fontSize * scale,
      labelWidth
    };
  }

  setWinnerHighlight(index, mode = 'winner') {
    if (index === null || index === undefined || index < 0) {
      this.highlightIndex = null;
      this.highlightOverlay?.remove();
      this.highlightOverlay = null;
      return;
    }
    this.highlightIndex = index;
    this.highlightMode = mode;
    if (!this.highlightOverlay) {
      this.highlightOverlay = document.createElement('div');
      this.highlightOverlay.className = 'wheel-winner-highlight';
      this.highlightOverlay.setAttribute('aria-hidden', 'true');
      this.canvas.parentElement.appendChild(this.highlightOverlay);
    }
    const count = Math.max(1, this.items.length);
    const slice = (Math.PI * 2) / count;
    const start = index * slice;
    const end = start + slice;
    const radiusPct = ((this.size / 2 - 34) / this.size) * 100;
    const points = ['50% 50%'];
    const divisions = Math.max(3, Math.ceil(slice / (Math.PI / 18)));
    for (let step = 0; step <= divisions; step += 1) {
      const angle = start + slice * step / divisions;
      points.push(`${(50 + Math.cos(angle) * radiusPct).toFixed(2)}% ${(50 + Math.sin(angle) * radiusPct).toFixed(2)}%`);
    }
    this.highlightOverlay.style.clipPath = `polygon(${points.join(',')})`;
    this.highlightOverlay.style.width = `${this.canvas.offsetWidth || this.size}px`;
    this.highlightOverlay.style.height = `${this.canvas.offsetHeight || this.size}px`;
    this.highlightOverlay.style.transform = `translate(-50%, -50%) rotate(${this.rotation}rad)`;
    this.highlightOverlay.classList.toggle('is-taken', mode === 'taken');
    this.highlightOverlay.classList.toggle('is-winner', mode !== 'taken');
  }

  spin(durationMs = 4600, excludeName = null) {
    if (this.isSpinning || this.items.length === 0) return Promise.resolve(null);

    this.setIdleSpin(false);
    this.isSpinning = true;
    window.ChristmasSFX.setWheelMusicSpinning(true);
    this.podEl.classList.add('is-spinning');
    this.podEl.classList.remove('is-winner');
    this.startBulbChase(true);

    const n = this.items.length;
    const slice = (Math.PI * 2) / n;
    const pointerAngle = -Math.PI / 2;

    let eligibleIndices = this.items
      .map((name, idx) => ({ name, idx }))
      .filter((entry) => entry.name !== excludeName)
      .map((entry) => entry.idx);
    if (eligibleIndices.length === 0) {
      eligibleIndices = this.items.map((_, idx) => idx);
    }

    const targetIndex = eligibleIndices[Math.floor(Math.random() * eligibleIndices.length)];
    this.pendingWinnerName = this.items[targetIndex];
    const safeOffset = 0.22 + Math.random() * 0.56;
    const twoPi = Math.PI * 2;
    const extraSpins = 6 + Math.floor(Math.random() * 3);

    let targetRotation = pointerAngle - (targetIndex + safeOffset) * slice;
    if (this.direction > 0) {
      while (targetRotation < this.rotation + extraSpins * twoPi) {
        targetRotation += twoPi;
      }
    } else {
      while (targetRotation > this.rotation - extraSpins * twoPi) {
        targetRotation -= twoPi;
      }
    }

    const startRotation = this.rotation;
    const totalDelta = targetRotation - startRotation;
    const startTime = performance.now();
    let lastPegUnit = Math.floor((pointerAngle - startRotation) / slice);

    return new Promise((resolve) => {
      const step = (now) => {
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / durationMs);
        const eased = 1 - Math.pow(1 - t, 4.4);
        this.rotation = startRotation + totalDelta * eased;

        const currentPegUnit = Math.floor((pointerAngle - this.rotation) / slice);
        if (currentPegUnit !== lastPegUnit) {
          lastPegUnit = currentPegUnit;
          window.ChristmasSFX.playTick(1 - t);
          this.onTick(this.getActiveIndex(this.rotation));
        }

        this.draw();

        if (t < 1) {
          this.rafId = requestAnimationFrame(step);
        } else {
          this.isSpinning = false;
          window.ChristmasSFX.setWheelMusicSpinning(false);
          this.podEl.classList.remove('is-spinning');
          this.podEl.classList.add('is-winner');
          this.startBulbChase(false);

          const winnerIdx = this.getActiveIndex(this.rotation);
          const winnerName = this.items[winnerIdx];
          this.onComplete(winnerName, winnerIdx);
          resolve({ name: winnerName, index: winnerIdx });
        }
      };

      this.rafId = requestAnimationFrame(step);
    });
  }

  renderWheelLayer() {
    const ctx = this.wheelLayerCtx;
    const size = this.size;
    const cx = size / 2;
    const cy = size / 2;
    const radius = size / 2 - 34;
    const n = this.items.length;
    const slice = (Math.PI * 2) / n;

    ctx.clearRect(0, 0, size, size);

    const rimRadius = size / 2 - 5;
    const rimGradient = ctx.createRadialGradient(cx - 62, cy - 74, 12, cx, cy, rimRadius);
    rimGradient.addColorStop(0, '#fff1b5');
    rimGradient.addColorStop(0.35, '#d6a445');
    rimGradient.addColorStop(0.58, '#fff0b2');
    rimGradient.addColorStop(0.78, '#966319');
    rimGradient.addColorStop(0.92, '#f2cf73');
    rimGradient.addColorStop(1, '#6d4611');
    ctx.beginPath();
    ctx.arc(cx, cy, rimRadius, 0, Math.PI * 2);
    ctx.fillStyle = rimGradient;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.beginPath();
    ctx.arc(cx, cy, rimRadius - 5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 247, 210, 0.94)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, rimRadius - 11, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(101, 63, 12, 0.9)';
    ctx.lineWidth = 2;
    ctx.stroke();

    for (let i = 0; i < n; i++) {
      const start = i * slice;
      const end = start + slice;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, start, end);
      ctx.closePath();

      const baseColor = this.palette[i % this.palette.length];
      const grad = ctx.createRadialGradient(cx - 28, cy - 44, 18, cx, cy, radius);
      grad.addColorStop(0, this.shadeColor(baseColor, 22));
      grad.addColorStop(0.52, baseColor);
      grad.addColorStop(1, this.shadeColor(baseColor, -24));
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255, 230, 157, 0.9)';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius - 5, start + 0.008, end - 0.008);
      ctx.closePath();
      ctx.strokeStyle = 'rgba(25, 15, 7, 0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Player label
      const mid = start + slice / 2;
      ctx.translate(cx, cy);
      ctx.rotate(mid);

      const lightWedge = ['#c78b2a', '#f3eee1'].includes(baseColor.toLocaleLowerCase());
      ctx.fillStyle = lightWedge ? '#35220d' : '#fff9e9';
      ctx.shadowColor = lightWedge ? 'rgba(255, 239, 194, 0.22)' : 'rgba(0, 0, 0, 0.68)';
      ctx.shadowBlur = 1.5;
      const fontSize = n > 20 ? 14 : n > 10 ? 17 : n > 7 ? 19 : 21;
      ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';

      const label = this.truncateName(this.items[i], n > 9 ? 11 : 14);
      ctx.lineJoin = 'round';
      ctx.lineWidth = 1;
      ctx.strokeStyle = lightWedge ? 'rgba(255, 249, 226, 0.58)' : 'rgba(10, 9, 8, 0.72)';
      ctx.strokeText(label, radius - 22, 0);
      ctx.fillText(label, radius - 22, 0);
      ctx.restore();
    }

    // Raised gold pins mark each segment boundary.
    for (let i = 0; i < n; i++) {
      const pegAngle = (i + 0.5) * slice;
      const px = cx + Math.cos(pegAngle) * (radius + 6);
      const py = cy + Math.sin(pegAngle) * (radius + 6);

      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, 5.2, 0, Math.PI * 2);
      const pegGrad = ctx.createRadialGradient(px - 1.5, py - 1.5, 0.5, px, py, 5.4);
      pegGrad.addColorStop(0, '#ffffff');
      pegGrad.addColorStop(0.46, '#ffe392');
      pegGrad.addColorStop(1, '#87520b');
      ctx.fillStyle = pegGrad;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
      ctx.shadowBlur = 3;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 247, 211, 0.8)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    [radius - 2, radius + 12, rimRadius - 15, rimRadius - 21].forEach((ringRadius, index) => {
      ctx.beginPath();
      ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
      ctx.strokeStyle = index % 2 === 0
        ? 'rgba(255, 238, 175, 0.84)'
        : 'rgba(89, 52, 9, 0.76)';
      ctx.lineWidth = index < 2 ? 1.5 : 2;
      ctx.stroke();
    });

    for (let i = 0; i < 48; i++) {
      const angle = (i / 48) * Math.PI * 2;
      const inner = rimRadius - (i % 4 === 0 ? 18 : 16);
      const outer = rimRadius - 12;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
      ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
      ctx.strokeStyle = i % 4 === 0 ? 'rgba(255, 249, 219, 0.85)' : 'rgba(91, 57, 11, 0.6)';
      ctx.lineWidth = i % 4 === 0 ? 1.5 : 0.8;
      ctx.stroke();
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();
    const sheen = ctx.createLinearGradient(cx, cy - radius, cx, cy + radius * 0.2);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
    sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0.03)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.ellipse(cx, cy - radius * 0.38, radius * 0.92, radius * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 55, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 235, 174, 0.96)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 60, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(72, 41, 8, 0.9)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  draw() {
    const activeIndex = this.getActiveIndex(this.rotation);
    if (activeIndex !== this.pointerColorIndex && this.flapperEl) {
      this.pointerColorIndex = activeIndex;
      const sectorColor = this.palette[activeIndex % this.palette.length];
      this.flapperEl.style.setProperty('--pointer-color', sectorColor);
    }
    this.canvas.style.transform = `translateZ(0) rotate(${this.rotation}rad)`;
    if (this.highlightOverlay && this.highlightIndex !== null) {
      this.highlightOverlay.style.transform = `translate(-50%, -50%) rotate(${this.rotation}rad)`;
    }
  }

  truncateName(str, max) {
    return str.length > max ? `${str.slice(0, max - 1)}…` : str;
  }

  shadeColor(hex, percent) {
    const num = parseInt(hex.replace('#', ''), 16);
    const amt = Math.round(2.55 * percent);
    const R = Math.max(0, Math.min(255, (num >> 16) + amt));
    const G = Math.max(0, Math.min(255, ((num >> 8) & 0x00ff) + amt));
    const B = Math.max(0, Math.min(255, (num & 0x0000ff) + amt));
    return `rgb(${R}, ${G}, ${B})`;
  }
};
