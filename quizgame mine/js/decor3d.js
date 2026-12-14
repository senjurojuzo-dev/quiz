(() => {
  const hung = new THREE.Group();
  const shelf = new THREE.Group();
  const clock = new THREE.Group();
  scene.add(hung, shelf, clock);

  const gold = () => mat("#e0b13e", { metalness: 0.6, roughness: 0.25 });
  const ball = (parent, r, color, x, y, z) =>
    add(parent, new THREE.SphereGeometry(r, 20, 20), mat(color, { metalness: 0.5, roughness: 0.2 }), x, y, z);
  const tube = (parent, top, bottom, h, color, x, y, z) =>
    add(parent, new THREE.CylinderGeometry(top, bottom, h, 20), mat(color), x, y, z);
  const colors = ["#c4162f", "#e0b13e", "#d9dde6", "#1f5fa8"];
  const twinkles = [];

  /* Ceiling garlands */
  const swagY = x => 8.25 - Math.sin((((x + 14) % 4) / 4) * Math.PI) * 0.8;

  needles(hung, 3200, dummy => {
    const x = rand(-14, 14);
    dummy.position.set(x, swagY(x) + rand(-0.14, 0.14), -3.75 + rand(-0.12, 0.14));
    dummy.rotation.set(rand(-0.8, 0.8), rand(-3, 3), Math.PI / 2 + rand(-1, 1));
  });

  for (let x = -14; x <= 14; x += 0.4) {
    twinkles.push(halo(hung, pick(["#ffd77a", "#ff8a6b", "#9fd8ff"]), 0.28, x, swagY(x) - 0.12, -3.5));
  }

  for (let x = -14; x <= 14; x += 4) {
    ball(hung, 0.2, "#c4162f", x, 7.95, -3.55);
    [-1, 1].forEach(side => {
      const bow = add(hung, new THREE.ConeGeometry(0.18, 0.45, 4), mat("#a3132b"), x + side * 0.22, 8.28, -3.55);
      bow.rotation.z = side * Math.PI / 2;
    });
  }

  /* Hanging ornaments */
  const ornaments = [-9.5, -7.8, -4.6, -2.7, 2.7, 4.4, 8.4, 9.8].map((x, i) => {
    const pivot = new THREE.Group();
    const length = 0.8 + (i % 3) * 0.45;
    pivot.position.set(x, 9, -2.6);
    box(pivot, 0.015, length, 0.015, "#c99a2e", 0, -length / 2, 0);
    ball(pivot, 0.22, colors[i % 4], 0, -length - 0.2, 0);
    hung.add(pivot);
    return pivot;
  });

  /* Wreath */
  needles(hung, 1100, dummy => {
    const a = rand(0, Math.PI * 2);
    const r = 0.8 + rand(-0.17, 0.17);
    dummy.position.set(Math.cos(a) * r, 6.15 + Math.sin(a) * r, -3.8 + rand(-0.08, 0.15));
    dummy.rotation.set(rand(-1, 1), rand(-1, 1), a + rand(-0.6, 0.6));
  });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    ball(hung, 0.09, i % 2 ? "#c4162f" : "#e0b13e", Math.cos(a) * 0.8, 6.15 + Math.sin(a) * 0.8, -3.58);
  }
  box(hung, 0.5, 0.2, 0.12, "#a3132b", 0, 5.35, -3.6);
  [-0.15, 0.15].forEach(x => box(hung, 0.15, 0.55, 0.06, "#a3132b", x, 5.05, -3.62).rotation.z = x);

  /* Framed pictures */
  function winterArt() {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 160;
    const g = c.getContext("2d");
    g.fillStyle = "#1c3566";
    g.fillRect(0, 0, 128, 160);
    g.fillStyle = "#e8eef5";
    g.fillRect(0, 118, 128, 42);
    g.fillStyle = "#155238";
    [[35, 60], [80, 40], [105, 75]].forEach(([x, y]) => {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 22, 125);
      g.lineTo(x - 22, 125);
      g.fill();
    });
    g.fillStyle = "#fff";
    for (let i = 0; i < 60; i++) g.fillRect(rand(0, 128), rand(0, 115), 2, 2);
    return new THREE.CanvasTexture(c);
  }

  [-3.1, 3.1].forEach(x => {
    box(hung, 1.35, 1.65, 0.12, "#a67c2c", x, 5.2, -3.9);
    add(hung, new THREE.PlaneGeometry(1.1, 1.4), new THREE.MeshStandardMaterial({ map: winterArt() }), x, 5.2, -3.82);
  });

  /* Bookshelf */
  box(shelf, 2.8, 5, 0.2, "#2e180c", 0, 2.5, -0.3);
  [-1.4, 1.4].forEach(x => box(shelf, 0.16, 5, 0.8, "#4a2814", x, 2.5, 0));
  [0.1, 1.35, 2.6, 3.85, 5].forEach(y => box(shelf, 2.95, 0.14, 0.85, "#5a3118", 0, y, 0));
  [0.17, 1.42, 2.67, 3.92].forEach(y => {
    for (let x = -1.2; x < 1.15;) {
      const w = rand(0.12, 0.24);
      const h = rand(0.65, 1);
      box(shelf, w, h, 0.5, pick(["#7e1022", "#1d4f8c", "#17603c", "#a67c2c", "#5b3a6e"]), x + w / 2, y + h / 2, 0.05);
      x += w + (Math.random() < 0.12 ? 0.3 : 0.02);
    }
  });
  needles(shelf, 350, dummy => {
    dummy.position.set(rand(-1.4, 1.4), 5.15 + rand(-0.08, 0.1), rand(0.2, 0.45));
    dummy.rotation.set(rand(-0.6, 0.6), rand(-3, 3), Math.PI / 2 + rand(-0.9, 0.9));
  });

  /* Grandfather clock */
  box(clock, 1.15, 0.5, 0.8, "#3b1f0f", 0, 0.25, 0);
  box(clock, 0.9, 3.2, 0.6, "#4a2814", 0, 2.1, 0);
  box(clock, 1.25, 1.3, 0.75, "#4a2814", 0, 4.35, 0);
  box(clock, 1.4, 0.18, 0.85, "#2e180c", 0, 5.08, 0);
  const face = add(clock, new THREE.CylinderGeometry(0.45, 0.45, 0.05, 32), mat("#f3e7cf"), 0, 4.35, 0.4);
  face.rotation.x = Math.PI / 2;
  add(clock, new THREE.TorusGeometry(0.46, 0.04, 10, 40), gold(), 0, 4.35, 0.43);
  box(clock, 0.04, 0.32, 0.02, "#111111", 0, 4.5, 0.44);
  box(clock, 0.24, 0.04, 0.02, "#111111", 0.11, 4.35, 0.44);
  box(clock, 0.5, 1.9, 0.02, "#140a05", 0, 2.2, 0.31);
  const pendulum = new THREE.Group();
  pendulum.position.set(0, 3.05, 0.35);
  box(pendulum, 0.03, 1.3, 0.02, "#c99a2e", 0, -0.65, 0);
  add(pendulum, new THREE.SphereGeometry(0.16, 20, 20), gold(), 0, -1.35, 0).scale.z = 0.3;
  clock.add(pendulum);

  /* Nutcrackers, candy canes and gifts by the fire */
  [-2.75, 2.75].forEach(x => {
    const guard = new THREE.Group();
    guard.position.set(x, 0, 0.9);
    [-0.12, 0.12].forEach(leg => tube(guard, 0.09, 0.09, 0.6, "#1c1c28", leg, 0.3, 0));
    tube(guard, 0.24, 0.27, 0.65, "#a3132b", 0, 0.92, 0);
    tube(guard, 0.28, 0.28, 0.08, "#e0b13e", 0, 0.65, 0);
    ball(guard, 0.2, "#e8b994", 0, 1.43, 0);
    box(guard, 0.24, 0.16, 0.08, "#f1ece2", 0, 1.32, 0.18);
    tube(guard, 0.2, 0.2, 0.45, "#16161f", 0, 1.8, 0);
    ball(guard, 0.07, "#e0b13e", 0, 2.08, 0);
    [-0.31, 0.31].forEach(arm => tube(guard, 0.07, 0.07, 0.6, "#a3132b", arm, 0.92, 0));
    hearth.add(guard);
  });

  const stripes = document.createElement("canvas");
  stripes.width = stripes.height = 64;
  const s = stripes.getContext("2d");
  s.fillStyle = "#f6f1e7";
  s.fillRect(0, 0, 64, 64);
  s.strokeStyle = "#c4162f";
  s.lineWidth = 20;
  for (let i = -64; i <= 128; i += 64) {
    s.beginPath();
    s.moveTo(i, 0);
    s.lineTo(i + 64, 64);
    s.stroke();
  }
  const candy = new THREE.CanvasTexture(stripes);
  candy.wrapS = candy.wrapT = THREE.RepeatWrapping;
  candy.repeat.set(7, 1);

  const curve = new THREE.CatmullRomCurve3(
    [[0, 0], [0, 1.2], [0.08, 1.46], [0.27, 1.52], [0.42, 1.34]].map(([x, y]) => new THREE.Vector3(x, y, 0))
  );
  [[-2.4, 1], [2.4, -1]].forEach(([x, side]) => {
    const cane = add(hearth, new THREE.TubeGeometry(curve, 48, 0.08, 12), new THREE.MeshStandardMaterial({ map: candy, roughness: 0.35 }), x, 0, 1.25);
    cane.scale.x = side;
    cane.rotation.z = side * 0.12;
  });

  present(hearth, 3.4, 1.4, 0.8, 0.6, 0.7, "#17603c", "#e0b13e", 0.5);
  present(hearth, 3.5, 2.3, 0.5, 0.35, 0.5, "#a3132b", "#e9e0d0", -0.4);
  present(tree, 2.1, 1, 0.65, 0.9, 0.65, "#5b3a6e", "#e0b13e", 0.2);
  present(tree, -2, 0.8, 0.55, 0.45, 0.55, "#17603c", "#e9e0d0", 0.7);

  /* Cocoa table */
  const table = new THREE.Group();
  scene.add(table);
  tube(table, 0.95, 0.95, 0.1, "#6b3d1f", 0, 0.7, 0);
  tube(table, 0.12, 0.2, 0.65, "#4a2814", 0, 0.35, 0);
  tube(table, 0.38, 0.38, 0.03, "#e9e0d0", 0.25, 0.77, 0.2);
  [[0.15, 0.15], [0.38, 0.28], [0.3, 0.05]].forEach(([x, z]) => tube(table, 0.12, 0.12, 0.05, "#a8692f", x, 0.81, z));
  const steam = [];
  [[-0.45, 0.1, "#a3132b"], [-0.1, -0.35, "#17603c"]].forEach(([x, z, color]) => {
    tube(table, 0.16, 0.14, 0.34, color, x, 0.92, z);
    add(table, new THREE.TorusGeometry(0.1, 0.03, 8, 20), mat(color), x - 0.18, 0.92, z);
    for (let i = 0; i < 3; i++) steam.push({ puff: halo(table, "#ffffff", 0.2, x, 1.2, z, 0.2), offset: i / 3 });
  });

  /* Toy train */
  const track = new THREE.Group();
  track.position.z = 0.4;
  tree.add(track);
  [2.58, 2.82].forEach(r => {
    const rail = add(track, new THREE.TorusGeometry(r, 0.025, 8, 100), mat("#9a9a9a", { metalness: 0.7, roughness: 0.3 }), 0, 0.06, 0);
    rail.rotation.x = Math.PI / 2;
  });

  const cars = ["#a3132b", "#17603c", "#1d4f8c", "#e0b13e"].map((color, i) => {
    const car = new THREE.Group();
    box(car, 0.34, 0.12, 0.55, "#222222", 0, 0.18, 0);
    if (i === 0) {
      const boiler = tube(car, 0.15, 0.15, 0.36, color, 0, 0.38, 0.09);
      boiler.rotation.x = Math.PI / 2;
      box(car, 0.34, 0.36, 0.2, color, 0, 0.42, -0.18);
      tube(car, 0.08, 0.05, 0.2, "#222222", 0, 0.6, 0.17);
      halo(car, "#ffe08a", 0.35, 0, 0.38, 0.32);
    } else {
      box(car, 0.32, 0.22, 0.48, color, 0, 0.35, 0);
      ball(car, 0.11, colors[i % 4], 0, 0.52, 0);
    }
    track.add(car);
    return car;
  });

  /* Layout and animation */
  function arrange() {
    const spread = Math.min(1, Math.max(0.5, window.innerWidth / window.innerHeight / 1.85));
    shelf.position.set(-10.4 * spread, 0, -3.5);
    clock.position.set(10.3 * spread, 0, -3.5);
    table.position.set(-3.3 * spread, 0, 2.2);
  }

  function move(ms) {
    const t = ms / 1000;
    twinkles.forEach((light, i) => light.material.opacity = 0.55 + Math.sin(t * 2 + i * 1.3) * 0.4);
    ornaments.forEach((o, i) => o.rotation.z = Math.sin(t * 0.9 + i) * 0.05);
    pendulum.rotation.z = Math.sin(t * Math.PI) * 0.12;
    steam.forEach(({ puff, offset }) => {
      const life = (t * 0.35 + offset) % 1;
      puff.position.y = 1.12 + life * 0.8;
      puff.material.opacity = Math.sin(life * Math.PI) * 0.25;
    });
    cars.forEach((car, i) => {
      const a = t * 0.55 - i * 0.24;
      car.position.set(Math.cos(a) * 2.7, 0, Math.sin(a) * 2.7);
      car.rotation.y = -a;
    });
    requestAnimationFrame(move);
  }

  window.addEventListener("resize", arrange);
  arrange();
  requestAnimationFrame(move);
})();