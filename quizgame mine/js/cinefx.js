const fx = (() => {
  scene.add(camera);

  /* Gloved hands */
  const glove = mat("#6b3b22", { roughness: 0.9, emissive: "#6b3b22", emissiveIntensity: 0.05 });
  const fur = mat("#f4efe6", { roughness: 1, emissive: "#f4efe6", emissiveIntensity: 0.15 });
  const sleeve = mat("#8f1024", { roughness: 0.95, emissive: "#8f1024", emissiveIntensity: 0.12 });
  const up = new THREE.Vector3(0, 1, 0);

  function limb(parent, a, b, radius, material) {
    const start = new THREE.Vector3(...a);
    const end = new THREE.Vector3(...b);
    const direction = end.clone().sub(start);
    const bone = add(parent, new THREE.CylinderGeometry(radius, radius, direction.length(), 18), material);
    bone.position.copy(start).add(end).multiplyScalar(0.5);
    bone.quaternion.setFromUnitVectors(up, direction.normalize());
    [start, end].forEach(p => add(parent, new THREE.SphereGeometry(radius, 18, 14), material, p.x, p.y, p.z));
  }

  /* The hands get their own scene, drawn after the room with the depth buffer cleared,
     so they can never poke through walls, furniture or the envelope. */
  const handScene = new THREE.Scene();
  handScene.add(new THREE.HemisphereLight("#fff0dc", "#3a1c10", 0.55));
  const handLight = new THREE.DirectionalLight("#ffe3c0", 1.2);
  handLight.position.set(0, 3, 2);
  handScene.add(handLight);

  const rig = new THREE.Group();
  rig.matrixAutoUpdate = false;
  rig.visible = false;
  handScene.add(rig);

  /* Invisible copy of the envelope: hides fingertips tucked behind it */
  const occluder = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.02), new THREE.MeshBasicMaterial({ colorWrite: false }));
  occluder.matrixAutoUpdate = false;
  occluder.renderOrder = -1;
  handScene.add(occluder);

  /* A smooth ellipsoid blob: the building block of the mittens */
  function blob(parent, material, x, y, z, rx, ry, rz) {
    const mesh = add(parent, new THREE.SphereGeometry(1, 40, 28), material, x, y, z);
    mesh.scale.set(rx, ry, rz);
    return mesh;
  }

  /* Built as a right hand with its origin on the envelope edge; the left one is mirrored */
  function makeHand(side) {
    const hand = new THREE.Group();
    hand.scale.set(side, 1, 1);

    /* Palm and back of the mitten, sitting just outside the paper's edge */
    blob(hand, glove, 0.1, -0.075, -0.05, 0.1, 0.135, 0.055);

    /* Finger block: wraps around behind the paper (hidden there) and lifts away when open */
    hand.fingers = new THREE.Group();
    hand.fingers.position.set(0.1, -0.075, -0.045);
    hand.add(hand.fingers);
    blob(hand.fingers, glove, -0.07, 0.0, 0.0, 0.14, 0.115, 0.04);

    /* Thumb: one smooth tapered shape resting on the front of the paper */
    hand.thumb = new THREE.Group();
    hand.thumb.position.set(0.1, -0.06, 0.03);
    hand.add(hand.thumb);
    blob(hand.thumb, glove, 0, 0, 0, 0.05, 0.05, 0.04);
    blob(hand.thumb, glove, -0.06, 0.012, 0, 0.085, 0.036, 0.03);

    /* Cuff and sleeve */
    limb(hand, [0.12, -0.17, -0.05], [0.2, -0.28, -0.01], 0.07, glove);
    limb(hand, [0.2, -0.28, -0.01], [0.24, -0.35, 0.01], 0.1, fur);
    limb(hand, [0.25, -0.38, 0.02], [0.88, -1.7, 0.55], 0.115, sleeve);

    rig.add(hand);
    return hand;
  }

  const hands = { "-1": makeHand(-1), "1": makeHand(1) };

  /* open: 1 = fingers and thumb spread away from the paper, 0 = pinched on it */
  function pose(hand, open) {
    hand.fingers.rotation.y = -open * 0.7;
    hand.thumb.rotation.z = -0.25;
    hand.thumb.rotation.y = open * 0.7;
  }

  const edge = new THREE.Vector3();

  /* reach: 0 = off screen, 1 = holding the envelope. grip: 0 = open, 1 = pinched. */
  function holdEnvelope(envelope, reach, grip, t) {
    rig.visible = reach > 0.001;
    if (!rig.visible) return;

    envelope.updateMatrixWorld(true);
    rig.matrix.copy(camera.matrixWorld);
    rig.matrixWorldNeedsUpdate = true;
    occluder.matrix.copy(envelope.matrixWorld);
    occluder.matrixWorldNeedsUpdate = true;

    [-1, 1].forEach(side => {
      const hand = hands[side];
      edge.set(side * 0.35, -0.08, 0);
      camera.worldToLocal(envelope.localToWorld(edge));

      const gone = 1 - reach;
      const hold = reach * Math.sin(t * 2.3 + side * 1.4) * 0.006;
      hand.position.set(edge.x + side * gone * 0.8, edge.y - gone * 1.6 + hold, edge.z + gone * 0.5);
      hand.rotation.z = side * gone * 0.2;
      pose(hand, 1 - grip * (1 - 0.05 * Math.sin(t * 3 + side)));
    });
  }

  window.drawHands = () => {
    if (!rig.visible) return;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(handScene, camera);
    renderer.autoClear = true;
  };

  /* Illustrated hands: flat vector art layered over the 3D view, glued to the envelope edges */
  const SKIN = "#f2b08c", SKIN_SHADE = "#e29a74", SKIN_LINE = "#b9704b";
  const handLayer = document.createElement("div");
  handLayer.style.cssText = "position:fixed;inset:0;z-index:24;pointer-events:none;display:none;overflow:hidden";
  document.body.appendChild(handLayer);

  function handArt(id) {
    const outline = `stroke="${SKIN_LINE}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
    const finger = (y, h) => `<rect x="-40" y="${y - h / 2}" width="230" height="${h}" rx="${h / 2}" fill="${SKIN}" ${outline}/>`;
    return `
      <svg width="1" height="1" style="position:absolute;left:0;top:0;overflow:visible">
        <defs>
          <clipPath id="cut${id}"><rect x="0" y="-400" width="900" height="1400"/></clipPath>
          <filter id="soft${id}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="7"/></filter>
        </defs>
        <g class="arm">
          <path d="M 205 150 L 300 150 L 470 640 L 330 700 Z" fill="${SKIN}" ${outline}/>
          <path d="M 262 300 L 372 276 L 432 470 L 300 530 Z" fill="#f6f0e6" ${outline}/>
          <path d="M 300 530 L 432 470 L 520 760 L 330 820 Z" fill="#c2233c" ${outline}/>
          <path d="M 110 -70 C 200 -92 285 -45 292 45 C 300 125 262 185 195 190 C 130 195 105 135 102 60 Z" fill="${SKIN}" ${outline}/>
        </g>
        <g clip-path="url(#cut${id})"><g class="fingers">
          ${[[-48, -3], [-10, -1], [28, 2], [64, 5]].map(([y, a], i) => `<g transform="rotate(${a} 190 ${y})">${finger(y, i === 3 ? 28 : 34)}</g>`).join("")}
        </g></g>
        <g class="thumb">
          <path d="M 172 148 C 125 160 55 112 -30 58" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="38" stroke-linecap="round" filter="url(#soft${id})" transform="translate(6 14)"/>
          <path d="M 172 148 C 125 160 55 112 -30 58" fill="none" stroke="${SKIN_LINE}" stroke-width="46" stroke-linecap="round"/>
          <path d="M 172 148 C 125 160 55 112 -30 58" fill="none" stroke="${SKIN}" stroke-width="38" stroke-linecap="round"/>
          <ellipse cx="-17" cy="52" rx="16" ry="10.5" transform="rotate(-32 -17 52)" fill="#f9cfb4" stroke="${SKIN_SHADE}" stroke-width="2"/>
        </g>
      </svg>`;
  }

  const handEls = [-1, 1].map(side => {
    const wrap = document.createElement("div");
    wrap.style.cssText = "position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform";
    wrap.innerHTML = handArt(side < 0 ? "L" : "R");
    handLayer.appendChild(wrap);
    return {
      side,
      wrap,
      fingers: wrap.querySelector(".fingers"),
      arm: wrap.querySelector(".arm"),
      thumb: wrap.querySelector(".thumb")
    };
  });

  const spot = new THREE.Vector3();
  const screenOf = (envelope, x, y) => {
    spot.set(x, y, 0);
    envelope.localToWorld(spot).project(camera);
    return { x: (spot.x + 1) / 2 * window.innerWidth, y: (1 - spot.y) / 2 * window.innerHeight };
  };

  /* reach: 0 = off screen, 1 = holding the envelope. grip: 0 = open, 1 = pinched. */
  function holdHands(envelope, reach, grip, t) {
    handLayer.style.display = reach > 0.001 ? "block" : "none";
    if (reach <= 0.001) return;

    envelope.updateMatrixWorld(true);
    const left = screenOf(envelope, -0.35, 0);
    const right = screenOf(envelope, 0.35, 0);
    const pixels = Math.hypot(right.x - left.x, right.y - left.y) / 0.7;
    const tilt = Math.atan2(right.y - left.y, right.x - left.x);
    const k = pixels * 0.0012;
    const gone = 1 - reach;

    handEls.forEach(({ side, wrap, fingers, arm, thumb }) => {
      const at = screenOf(envelope, side * 0.35, -0.08);
      const open = 1 - grip * (1 - 0.05 * Math.sin(t * 3 + side));
      const hold = reach * Math.sin(t * 2.3 + side * 1.4) * 0.006 * pixels;
      const x = at.x + side * gone * 0.8 * pixels;
      const y = at.y + gone * 1.6 * pixels + hold;
      wrap.style.transform = `translate(${x}px, ${y}px) rotate(${tilt}rad) scale(${side * k}, ${k}) rotate(${gone * 14}deg)`;

      const pull = `translate(${open * 55}px, ${open * 8}px)`;
      arm.setAttribute("transform", pull);
      fingers.setAttribute("transform", pull);
      thumb.setAttribute("transform", `${pull} rotate(${open * 24} 175 150)`);
    });
  }

  /* Sounds */
  let audio = null;
  const played = new Set();

  function context() {
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    return audio;
  }

  function noise(duration, type, frequency, volume) {
    const a = context();
    const buffer = a.createBuffer(1, a.sampleRate * duration, a.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2);
    const source = a.createBufferSource();
    const filter = a.createBiquadFilter();
    const gain = a.createGain();
    source.buffer = buffer;
    filter.type = type;
    filter.frequency.value = frequency;
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(a.destination);
    source.start();
  }

  function chime() {
    const a = context();
    [784, 988, 1175, 1568].forEach((frequency, i) => {
      const start = a.currentTime + i * 0.12;
      const tone = a.createOscillator();
      const gain = a.createGain();
      tone.frequency.value = frequency;
      gain.gain.setValueAtTime(0.18, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 1.2);
      tone.connect(gain).connect(a.destination);
      tone.start(start);
      tone.stop(start + 1.2);
    });
  }

  return {
    chime,
    once(key, play) {
      if (played.has(key)) return;
      played.add(key);
      play();
    },
    hands: holdHands,
    step: () => noise(0.16, "lowpass", 260, 0.9),
    rustle: () => noise(0.5, "bandpass", 3200, 0.35)
  };    
})();