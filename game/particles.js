// Volumetric Bokeh Snowfall + Studio Celebration Particles
window.ChristmasParticles = (() => {
  const snowCanvas = document.getElementById('snowCanvas');
  const fxCanvas = document.getElementById('fxCanvas');
  const snowCtx = snowCanvas.getContext('2d');
  const fxCtx = fxCanvas.getContext('2d');

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let width = 0;
  let height = 0;
  let flakes = [];
  let bursts = [];
  let bolts = [];
  let windAngle = 0;
  let animationFrameId = null;
  let lastFrameTime = 0;

  const CONFETTI_COLORS = ['#f5dfab', '#e4b85c', '#c4233b', '#22b570', '#ffffff', '#d4a24c'];

  function scheduleFrame() {
    if (animationFrameId !== null || document.hidden) return;
    animationFrameId = window.requestAnimationFrame(frame);
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    width = window.innerWidth;
    height = window.innerHeight;
    [snowCanvas, fxCanvas].forEach((c) => {
      c.width = width * dpr;
      c.height = height * dpr;
      c.style.width = `${width}px`;
      c.style.height = `${height}px`;
    });
    snowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    initFlakes();
    scheduleFrame();
  }

  function initFlakes() {
    const count = prefersReducedMotion ? 20 : Math.min(95, Math.floor((width * height) / 17000));
    flakes = Array.from({ length: count }, () => {
      const depth = Math.random();
      const isBokeh = depth > 0.84;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: isBokeh ? 4.5 + depth * 5 : 1 + depth * 2.6,
        vy: 0.32 + depth * 1.15,
        vx: (Math.random() - 0.5) * 0.35,
        alpha: isBokeh ? 0.12 + Math.random() * 0.14 : 0.22 + depth * 0.55,
        swayPhase: Math.random() * Math.PI * 2,
        isBokeh,
        isGold: depth > 0.91
      };
    });
  }

  function burst(x, y, count = 56, includeCoins = false) {
    if (prefersReducedMotion) return;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.4 + Math.random() * 8.5;
      const isCoin = includeCoins && i % 6 === 0;
      bursts.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3.4,
        gravity: 0.2 + Math.random() * 0.08,
        drag: 0.984,
        size: isCoin ? 10 : 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.22,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        life: 1,
        decay: 0.012 + Math.random() * 0.01,
        isCoin
      });
    }
    scheduleFrame();
  }

  function burstDual() {
    burst(width * 0.28, height * 0.45, 48, true);
    burst(width * 0.72, height * 0.45, 48, true);
    burst(width * 0.5, height * 0.35, 38, true);
  }

  function buildBoltSegments(x1, y1, x2, y2, displace) {
    if (displace < 6) {
      return [{ x1, y1, x2, y2 }];
    }
    const midX = (x1 + x2) / 2 + (Math.random() - 0.5) * displace;
    const midY = (y1 + y2) / 2 + (Math.random() - 0.5) * displace;
    return [
      ...buildBoltSegments(x1, y1, midX, midY, displace * 0.55),
      ...buildBoltSegments(midX, midY, x2, y2, displace * 0.55)
    ];
  }

  function burstLightning(x, y, boltCount = 10) {
    if (prefersReducedMotion) return;
    const glowColors = ['#ff2e74', '#ff70a6', '#ffd984', '#8fe8ff'];
    for (let i = 0; i < boltCount; i++) {
      const angle = (i / boltCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const dist = Math.min(width, height) * (0.28 + Math.random() * 0.28);
      const ex = x + Math.cos(angle) * dist;
      const ey = y + Math.sin(angle) * dist;
      const segments = buildBoltSegments(x, y, ex, ey, 68);

      // Add a secondary fork branch halfway along the main arc
      if (segments.length > 4) {
        const branchStart = segments[Math.floor(segments.length * 0.45)];
        const bAngle = angle + (Math.random() > 0.5 ? 0.55 : -0.55);
        const bDist = dist * 0.42;
        segments.push(
          ...buildBoltSegments(
            branchStart.x1,
            branchStart.y1,
            branchStart.x1 + Math.cos(bAngle) * bDist,
            branchStart.y1 + Math.sin(bAngle) * bDist,
            34
          )
        );
      }

      bolts.push({
        segments,
        glow: glowColors[i % glowColors.length],
        life: 1,
        decay: 0.017 + Math.random() * 0.012,
        width: 1.8 + Math.random() * 1.4
      });
    }

    // Crisp electric micro-sparks radiating outward
    burstClashSparks(x, y, 72);
  }

  function burstClashSparks(x, y, count = 72) {
    if (prefersReducedMotion) return;
    const sparkColors = ['#ffffff', '#ffd4e6', '#ff4785', '#99ebff', '#ffe8a8'];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 5 + Math.random() * 16;
      bursts.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity: 0.14,
        drag: 0.945,
        size: 9 + Math.random() * 18,
        rot: 0,
        vRot: 0,
        color: sparkColors[i % sparkColors.length],
        life: 1,
        decay: 0.02 + Math.random() * 0.016,
        isSpark: true
      });
    }
    scheduleFrame();
  }

  function frame(now) {
    animationFrameId = null;
    if (document.hidden) {
      lastFrameTime = 0;
      return;
    }

    const frameScale = lastFrameTime
      ? Math.min((now - lastFrameTime) / (1000 / 60), 3)
      : 1;
    lastFrameTime = now;
    snowCtx.clearRect(0, 0, width, height);
    windAngle += 0.006 * frameScale;
    const wind = Math.sin(windAngle) * 0.28;

    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      if (!prefersReducedMotion) {
        f.swayPhase += 0.016 * frameScale;
        f.x += (f.vx + wind + Math.sin(f.swayPhase) * 0.32) * frameScale;
        f.y += f.vy * frameScale;

        if (f.y > height + 14) {
          f.y = -14;
          f.x = Math.random() * width;
        }
        if (f.x > width + 14) f.x = -14;
        if (f.x < -14) f.x = width + 14;
      }

      snowCtx.save();
      snowCtx.globalAlpha = f.alpha;
      if (f.isBokeh) {
        const g = snowCtx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
        g.addColorStop(0, f.isGold ? 'rgba(245, 223, 171, 0.9)' : 'rgba(255, 255, 255, 0.85)');
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        snowCtx.fillStyle = g;
      } else {
        snowCtx.fillStyle = f.isGold ? '#f5dfab' : '#ffffff';
      }
      snowCtx.beginPath();
      snowCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      snowCtx.fill();
      snowCtx.restore();
    }

    if (bursts.length > 0 || bolts.length > 0) {
      fxCtx.clearRect(0, 0, width, height);

      // Draw branching electric lightning bolts
      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i];
        b.life -= b.decay * frameScale;
        if (b.life <= 0) {
          bolts.splice(i, 1);
          continue;
        }
        // Subtle electric flicker
        const flicker = Math.random() > 0.2 ? 1 : 0.45;
        fxCtx.save();
        fxCtx.globalAlpha = Math.max(0, b.life * flicker);
        fxCtx.lineCap = 'round';
        fxCtx.lineJoin = 'round';
        fxCtx.strokeStyle = '#ffffff';
        fxCtx.shadowColor = b.glow;
        fxCtx.shadowBlur = 18;
        fxCtx.lineWidth = b.width * b.life;
        fxCtx.beginPath();
        for (let s = 0; s < b.segments.length; s++) {
          const seg = b.segments[s];
          fxCtx.moveTo(seg.x1, seg.y1);
          fxCtx.lineTo(seg.x2, seg.y2);
        }
        fxCtx.stroke();
        fxCtx.restore();
      }

      for (let i = bursts.length - 1; i >= 0; i--) {
        const p = bursts[i];
        const drag = Math.pow(p.drag, frameScale);
        p.vx *= drag;
        p.vy = p.vy * drag + p.gravity * frameScale;
        p.x += p.vx * frameScale;
        p.y += p.vy * frameScale;
        p.rot += p.vRot * frameScale;
        p.life -= p.decay * frameScale;

        if (p.life <= 0 || p.y > height + 40) {
          bursts.splice(i, 1);
          continue;
        }

        fxCtx.save();
        fxCtx.globalAlpha = Math.max(0, p.life);
        fxCtx.translate(p.x, p.y);
        if (!p.isSpark) fxCtx.rotate(p.rot);

        if (p.isSpark) {
          const speed = Math.hypot(p.vx, p.vy);
          const angle = Math.atan2(p.vy, p.vx);
          fxCtx.rotate(angle);
          fxCtx.strokeStyle = p.color;
          fxCtx.shadowColor = p.color;
          fxCtx.shadowBlur = 10;
          fxCtx.lineWidth = 2.2;
          fxCtx.beginPath();
          fxCtx.moveTo(-Math.min(p.size, speed * 2.1), 0);
          fxCtx.lineTo(4, 0);
          fxCtx.stroke();
        } else if (p.isCoin) {
          fxCtx.fillStyle = '#e4b85c';
          fxCtx.strokeStyle = '#fff5d6';
          fxCtx.lineWidth = 1.4;
          fxCtx.beginPath();
          fxCtx.arc(0, 0, p.size * 0.72, 0, Math.PI * 2);
          fxCtx.fill();
          fxCtx.stroke();
          fxCtx.fillStyle = '#2d1c04';
          fxCtx.font = 'bold 9px sans-serif';
          fxCtx.textAlign = 'center';
          fxCtx.textBaseline = 'middle';
          fxCtx.fillText('₱', 0, 0.5);
        } else {
          fxCtx.fillStyle = p.color;
          fxCtx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.58);
        }
        fxCtx.restore();
      }
    }

    if (!prefersReducedMotion) scheduleFrame();
  }

  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (animationFrameId !== null) window.cancelAnimationFrame(animationFrameId);
      animationFrameId = null;
      lastFrameTime = 0;
    } else {
      scheduleFrame();
    }
  });
  resize();

  return { burst, burstDual, burstClashSparks, burstLightning };
})();
