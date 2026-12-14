(() => {
  const spread = () => Math.min(1, Math.max(0.5, window.innerWidth / window.innerHeight / 1.85));
  const clamp = v => Math.min(1, Math.max(0, v));
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const vec = (x, y, z) => new THREE.Vector3(x, y, z);

  /* Envelope */
  const paper = color => mat(color, { side: THREE.DoubleSide, emissive: color, emissiveIntensity: 0.18 });
  const shape = list => {
    const s = new THREE.Shape();
    list.forEach(([x, y], i) => s[i ? "lineTo" : "moveTo"](x, y));
    return new THREE.ShapeGeometry(s);
  };

  const envelope = new THREE.Group();
  add(envelope, new THREE.BoxGeometry(0.7, 0.45, 0.02), paper("#d9c49a"));
  add(envelope, shape([[-0.35, 0.225], [0, -0.03], [0.35, 0.225], [0.35, -0.225], [-0.35, -0.225]]), paper("#efdfb8"), 0, 0, 0.025);

  const flap = new THREE.Group();
  flap.position.set(0, 0.225, 0.032);
  add(flap, shape([[-0.35, 0], [0.35, 0], [0, -0.27]]), paper("#e6d2a6"));
  const seal = add(flap, new THREE.CylinderGeometry(0.055, 0.055, 0.025, 24), paper("#b3122e"), 0, -0.24, 0.012);
  seal.rotation.x = Math.PI / 2;
  const sealArt = document.createElement("canvas");
  sealArt.width = 256;
  sealArt.height = 256;
  const sealContext = sealArt.getContext("2d");
  sealContext.beginPath();
  sealContext.arc(128, 128, 126, 0, Math.PI * 2);
  sealContext.fillStyle = "#a7192d";
  sealContext.fill();
  sealContext.lineWidth = 8;
  sealContext.strokeStyle = "#f6c945";
  sealContext.stroke();
  const sealTexture = new THREE.CanvasTexture(sealArt);
  sealTexture.encoding = THREE.sRGBEncoding;
  const sealLogo = new Image();
  sealLogo.onload = () => {
    sealContext.save();
    sealContext.beginPath();
    sealContext.arc(128, 128, 88, 0, Math.PI * 2);
    sealContext.clip();
    sealContext.drawImage(sealLogo, 40, 40, 176, 176);
    sealContext.restore();
    sealTexture.needsUpdate = true;
  };
  sealLogo.src = "../jsml-icon.png";
  add(flap, new THREE.PlaneGeometry(0.092, 0.092), new THREE.MeshBasicMaterial({
    map: sealTexture,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1
  }), 0, -0.24, 0.026);
  envelope.add(flap);

  const art = document.createElement("canvas");
  art.width = 620;
  art.height = 400;
  const g = art.getContext("2d");
  g.fillStyle = "#0e4b3a";
  g.fillRect(0, 0, 620, 400);
  g.strokeStyle = "#f6c945";
  g.lineWidth = 16;
  g.strokeRect(16, 16, 588, 368);
  g.textAlign = "center";
  g.fillStyle = "#fff8ea";
  g.font = "600 42px Poppins, sans-serif";
  g.fillText("CASH PRIZE UP TO", 310, 130);
  g.fillStyle = "#f6c945";
  g.font = "700 130px Poppins, sans-serif";
  g.fillText("₱**,000", 310, 280);

  const letter = add(envelope, new THREE.PlaneGeometry(0.62, 0.4),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(art) }), 0, 0, 0.016);
  scene.add(envelope);

  const beacon = halo(scene, "#ffe08a", 1.3, 0, 0, 0, 0.45);
  beacon.visible = false;

  /* Sparkle trail */
  const sparkles = (() => {
    const count = 70;
    const position = new Float32Array(count * 3).fill(999);
    const color = new Float32Array(count * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(color, 3));
    const cloud = new THREE.Points(geometry, new THREE.PointsMaterial({
      map: glow, size: 0.11, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    cloud.frustumCulled = false;
    scene.add(cloud);

    const tints = ["#ffd36a", "#ff9ad5", "#ffffff", "#9af0d0"].map(c => new THREE.Color(c));
    const life = new Float32Array(count);
    const tint = Array.from({ length: count }, () => tints[0]);
    const drift = Array.from({ length: count }, () => vec(0, 0, 0));
    let next = 0;

    return {
      emit(origin, amount) {
        for (let n = 0; n < amount; n++) {
          const i = next++ % count;
          position.set([origin.x + rand(-0.3, 0.3), origin.y + rand(-0.2, 0.2), origin.z + rand(-0.3, 0.3)], i * 3);
          drift[i].set(rand(-0.15, 0.15), rand(-0.1, 0.35), rand(-0.15, 0.15));
          tint[i] = pick(tints);
          life[i] = 1;
        }
      },
      update(dt) {
        for (let i = 0; i < count; i++) {
          life[i] = Math.max(0, life[i] - dt * 0.9);
          position[i * 3] += drift[i].x * dt;
          position[i * 3 + 1] += drift[i].y * dt;
          position[i * 3 + 2] += drift[i].z * dt;
          const glowAmount = life[i] * life[i] * (0.6 + 0.4 * Math.sin(life[i] * 40 + i));
          color.set([tint[i].r * glowAmount, tint[i].g * glowAmount, tint[i].b * glowAmount], i * 3);
        }
        geometry.attributes.position.needsUpdate = true;
        geometry.attributes.color.needsUpdate = true;
      },
      hide() { cloud.visible = false; }
    };
  })();

  const spinTurn = new THREE.Quaternion();
  const flutterTurn = new THREE.Quaternion();
  const flutterEuler = new THREE.Euler();
  const zAxis = vec(0, 0, 1);
  const sideways = vec(1, 0, 0);
  const upwards = vec(0, 1, 0);
  let previous = 0;

  const restPosition = () => vec(-3.3 * spread() + 0.42, 0.85, 1.78);
  const restTurn = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0.25));

  function restEnvelope() {
    envelope.visible = true;
    envelope.position.copy(restPosition());
    envelope.quaternion.copy(restTurn);
    flap.rotation.x = 0;
    flap.position.z = 0.032;
    letter.position.y = 0;
    beacon.position.copy(restPosition());
  }

  /* Overlay */
  const overlay = document.createElement("div");
  overlay.className = "cine";
  overlay.innerHTML = `
    <div class="prize">
      <img class="prize-logo" src="../jsml-icon.png" alt="JSML">
      <h2 class="prize-title">May Alam Ka Ba?</h2>
      <div class="prize-script">
        <svg class="brush" viewBox="0 0 400 80" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="brushGold" x1="0" x2="1"><stop offset="0" stop-color="#f5d995"/><stop offset="1" stop-color="#e8bb5c"/></linearGradient>
            <filter id="brushRough" x="-5%" y="-20%" width="110%" height="140%">
              <feTurbulence type="fractalNoise" baseFrequency="0.015 0.45" numOctaves="2" seed="4" result="noise"/>
              <feDisplacementMap in="SourceGraphic" in2="noise" scale="10"/>
            </filter>
          </defs>
          <path filter="url(#brushRough)" fill="url(#brushGold)" d="M8 46 C 22 28 70 22 130 24 L 300 14 C 350 12 388 20 396 30 L 382 40 C 394 50 382 62 350 64 L 250 70 C 160 76 70 72 28 66 C 10 62 2 56 8 46 Z"/>
        </svg>
        <span>Baka May Pera Ka Na!</span>
        <svg class="sparks" viewBox="0 0 42 28" aria-hidden="true"><path d="M3 22 L13 13 M17 12 L21 2 M26 19 L39 15"/></svg>
      </div>
      <p class="prize-line">Your random knowledge might finally pay off!</p>
      <svg class="swoosh" viewBox="0 0 150 10" aria-hidden="true"><path d="M2 7 Q 75 -3 148 5"/></svg>
      <p class="prize-label">CASH PRIZE UP TO</p>
      <p class="prize-money">₱**,000!</p>
    </div>`;
  document.body.appendChild(overlay);
  overlay.style.display = "none";

  let mode = "idle";
  let onDone = null;
  let began = null;
  let leaving = null;
  let from = null;
  let revealedPrize = false;
  const drumRoll = new Audio("../Drum Roll - Sound Effect (HD) [Ek56AgxwybI].mp3");
  drumRoll.preload = "auto";
  drumRoll.volume = 0.48;
  let drumRollFade = 0;
  let drumRollStarted = false;
  let drumRollStopping = false;

  function primeDrumRoll() {
    drumRoll.muted = true;
    drumRoll.currentTime = 0;
    drumRoll.play().then(() => {
      if (drumRollStarted) {
        drumRoll.muted = false;
        return;
      }
      drumRoll.pause();
      drumRoll.currentTime = 0;
      drumRoll.muted = false;
    }).catch(() => {
      drumRoll.muted = false;
    });
  }

  function startDrumRoll() {
    if (drumRollStarted) return;
    drumRollStarted = true;
    drumRollStopping = false;
    drumRoll.currentTime = 0;
    drumRoll.volume = 0.48;
    drumRoll.play().catch(() => {});
  }

  function stopDrumRoll() {
    if (drumRoll.paused || drumRollStopping) return;
    drumRollStopping = true;
    cancelAnimationFrame(drumRollFade);
    const startVolume = drumRoll.volume;
    const started = performance.now();
    const fade = now => {
      const progress = Math.min(1, (now - started) / 450);
      drumRoll.volume = startVolume * (1 - progress);
      if (progress < 1) {
        drumRollFade = requestAnimationFrame(fade);
      } else {
        drumRoll.pause();
        drumRoll.currentTime = 0;
        drumRoll.volume = 0.48;
        drumRollFade = 0;
        drumRollStopping = false;
      }
    };
    drumRollFade = requestAnimationFrame(fade);
  }

  const startPosition = vec(0, 4.2, 15.5);
  const startLook = vec(0, 2.9, -1);

  function reveal() {
    if (revealedPrize) return;
    revealedPrize = true;
    overlay.classList.add("reveal");
    confetti(220);
  }

  function finish() {
    if (mode === "leaving") return;
    mode = "leaving";
    stopDrumRoll();
    leaving = null;
    sparkles.hide();
    beacon.visible = false;
    overlay.remove();
    document.body.classList.remove("cinema");
    window.playCinematic = null;
    if (onDone) onDone();
  }

  /* Called by the Start the Game button; runs the walk-in, then onDone shows the game */
  window.playCinematic = done => {
    onDone = done;
    mode = "playing";
    began = null;
    drumRollStarted = false;
    envelope.visible = true;
    beacon.visible = true;
    overlay.style.display = "";
    overlay.classList.add("playing");
    document.body.classList.add("cinema");
    primeDrumRoll();
    window.cinematic = cinematicFrame;
  };
  document.addEventListener("keydown", event => {
    if (event.code === "Space" && mode === "playing") {
      event.preventDefault();
      event.stopImmediatePropagation();
      finish();
      return;
    }
    if (!revealedPrize || event.key !== "Enter") return;
    event.preventDefault();
    event.stopImmediatePropagation();
    finish();
  }, true);

  /* Camera timeline */
  const cinematicFrame = ms => {
    const home = camera.position.clone();
    const dt = Math.min(0.05, (ms - previous) / 1000);
    previous = ms;

    if (mode === "waiting") {
      restEnvelope();
      camera.position.copy(startPosition);
      camera.lookAt(startLook);
      return;
    }

    if (mode === "leaving") {
      if (leaving === null) {
        leaving = ms;
        from = camera.userData.last || home.clone();
        restEnvelope();
      }
      const p = ease(clamp((ms - leaving) / 1800));
      camera.position.copy(from).lerp(home, p);
      camera.lookAt((camera.userData.look || startLook).clone().lerp(startLook, p));
      if (p === 1) window.cinematic = null;
      return;
    }

    if (began === null) began = ms;
    const t = (ms - began) / 1000;
    const table = vec(-3.3 * spread(), 0.9, 2.0);
    const phase = (a, length) => ease(clamp((t - a) / length));

    const walk = clamp(t / 4.5);
    if (t >= 6.6) startDrumRoll();
    if (t >= 11.55) stopDrumRoll();
    const moved = (1 - Math.cos(Math.PI * walk)) / 2;
    const step = Math.floor(walk * 6);
    if (step > 0 && step < 6) fx.once(`step${step}`, fx.step);

    const lift = phase(5, 1.8);

    const position = startPosition.clone().lerp(vec(table.x * 0.8, 2.9, 5.2), moved);
    position.y += Math.sin(walk * Math.PI * 12) * 0.022 * Math.sin(walk * Math.PI);
    const look = startLook.clone().lerp(table, moved).lerp(vec(table.x * 0.6, 2.5, -2), lift);

    position.lerp(home, 1 - ease(clamp(t / 1.2)));
    camera.position.copy(position);
    camera.lookAt(look);
    camera.updateMatrixWorld();
    camera.userData.last = position.clone();
    camera.userData.look = look.clone();

    const rest = restPosition();

    /* Whimsy: it takes off twirling and fluttering, drifts in a lazy corkscrew,
       then settles into a gentle hover in front of the camera. */
    const wild = 1 - ease(clamp(lift / 0.9));
    const bob = Math.sin(t * 2.2) * 0.014 * lift;
    const held = camera.localToWorld(vec(0, -0.12 + bob, -1.5));
    envelope.position.copy(rest).lerp(held, lift);
    envelope.position.y = rest.y + (held.y - rest.y) * Math.sin(lift * Math.PI / 2);
    sideways.set(1, 0, 0).applyQuaternion(camera.quaternion);
    upwards.set(0, 1, 0).applyQuaternion(camera.quaternion);
    envelope.position
      .addScaledVector(sideways, Math.sin(lift * Math.PI * 2) * wild * 0.4)
      .addScaledVector(upwards, Math.sin(lift * Math.PI * 2) * wild * 0.15);

    envelope.quaternion.copy(restTurn).slerp(camera.quaternion, lift);
    flutterTurn.setFromEuler(flutterEuler.set(Math.sin(lift * Math.PI * 2) * 0.12 * wild, Math.sin(lift * Math.PI * 2) * 0.12 * wild, 0));
    spinTurn.setFromAxisAngle(zAxis, wild * Math.PI * 0.5 + Math.sin(t * 1.7) * 0.03 * lift);
    envelope.quaternion.multiply(flutterTurn).multiply(spinTurn);

    if (lift > 0 && lift < 1) sparkles.emit(envelope.position, 2);
    else if (lift === 1 && t < 9.8 && Math.random() < 0.15) sparkles.emit(envelope.position, 1);
    sparkles.update(dt);
    if (lift > 0) fx.once("lift", fx.rustle);

    const open = phase(7.1, 2.4);
    flap.rotation.x = -Math.PI * open;
    flap.position.z = open > 0.5 ? -0.016 : 0.032;
    letter.position.y = phase(9.4, 1.7) * 0.36;
    if (open > 0) fx.once("open", fx.rustle);

    beacon.position.copy(envelope.position);
    beacon.material.opacity = 0.45 * (1 - lift) + 0.25 * open;

    if (t > 12) {
      fx.once("chime", fx.chime);
      reveal();
    }
  };

  restEnvelope();
})();
