const sceneCanvas = document.getElementById("scene");
const renderer = new THREE.WebGLRenderer({ canvas: sceneCanvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.background = new THREE.Color("#140907");
scene.fog = new THREE.Fog("#140907", 16, 30);
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 60);

/* Helpers */
const rand = (min, max) => min + Math.random() * (max - min);
const pick = list => list[Math.floor(Math.random() * list.length)];
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });

function add(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

const box = (parent, w, h, d, color, x, y, z) => add(parent, new THREE.BoxGeometry(w, h, d), mat(color), x, y, z);

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, "rgba(255,255,255,1)");
  fade.addColorStop(0.3, "rgba(255,255,255,.55)");
  fade.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = fade;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

const glow = glowTexture();

function halo(parent, color, size, x, y, z, opacity = 0.8) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glow, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  }));
  sprite.position.set(x, y, z);
  sprite.scale.set(size, size, 1);
  parent.add(sprite);
  return sprite;
}

function points(parent, count, size, color, place) {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) positions.set(place(), i * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const cloud = new THREE.Points(geometry, new THREE.PointsMaterial({
    map: glow, color, size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  }));
  parent.add(cloud);
  return cloud;
}

function needles(parent, count, place) {
  const mesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.07, 0.38, 4), mat("#ffffff"), count);
  const dummy = new THREE.Object3D();
  const shades = ["#0f3d26", "#175235", "#1f6a41", "#123f2c"].map(c => new THREE.Color(c));
  for (let i = 0; i < count; i++) {
    place(dummy);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, pick(shades));
  }
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
}

/* Floor, wall and rug */
for (let x = -16; x <= 16; x += 0.8) {
  box(scene, 0.77, 0.2, 14, pick(["#4a2a16", "#553019", "#432513"]), x, -0.1, 2);
}
box(scene, 34, 14, 0.2, "#3d1514", 0, 7, -4.1);
for (let x = -16; x <= 16; x += 1.1) box(scene, 0.06, 12, 0.02, "#52201b", x, 7, -3.99);
box(scene, 34, 1.5, 0.08, "#2c150b", 0, 0.75, -3.96);
box(scene, 34, 0.12, 0.16, "#6b3d1f", 0, 1.55, -3.93);

[[4.2, "#6d0f1f"], [3.8, "#c99a2e"], [3.65, "#7c1224"]].forEach(([radius, color], i) => {
  const rug = add(scene, new THREE.CylinderGeometry(radius, radius, 0.02, 64), mat(color, { roughness: 1 }), 0, 0.02 + i * 0.012, 0.8);
  rug.scale.z = 0.6;
});

/* Fireplace */
const hearth = new THREE.Group();
scene.add(hearth);
const stone = () => pick(["#6f625a", "#7d6e63", "#615650", "#86766a"]);

for (let row = 0; row < 6; row++) {
  const y = row * 0.45 + 0.225;
  if (row < 4) {
    [-1.6, 1.6].forEach(x => box(hearth, 0.97, 0.42, rand(0.98, 1.08), stone(), x, y, 0));
  } else {
    [-1.575, -0.525, 0.525, 1.575].forEach(x => box(hearth, 1.02, 0.42, rand(0.98, 1.08), stone(), x, y, 0));
  }
}

box(hearth, 2.25, 1.85, 0.1, "#120806", 0, 0.92, -0.45);
box(hearth, 4.6, 0.16, 1.7, "#4d433e", 0, 0.08, 0.25);
box(hearth, 4.7, 0.25, 1.35, "#5a3118", 0, 2.82, 0);

[[-0.15, 0.3, 0.12], [0.15, 0.3, -0.12], [0, 0.5, 0.04]].forEach(([x, y, tilt]) => {
  const log = add(hearth, new THREE.CylinderGeometry(0.13, 0.15, 1.5, 12), mat("#3b2010", { emissive: "#3a1002" }), x, y, 0.1);
  log.rotation.z = Math.PI / 2 + tilt;
  log.rotation.y = tilt * 3;
});

const flames = [-0.4, -0.15, 0.1, 0.35, 0].map((x, i) =>
  halo(hearth, i % 2 ? "#ff7a18" : "#ffb02e", 0.8, x, 0.7, 0.1 + i * 0.02)
);
const embers = points(hearth, 90, 0.11, "#ff9a2e", () => [rand(-0.7, 0.7), rand(0.3, 1.8), rand(-0.1, 0.35)]);

const stockingShape = new THREE.Shape();
stockingShape.moveTo(-0.18, 0);
stockingShape.lineTo(0.18, 0);
stockingShape.lineTo(0.18, -0.55);
stockingShape.quadraticCurveTo(0.18, -0.86, -0.12, -0.86);
stockingShape.lineTo(-0.34, -0.84);
stockingShape.quadraticCurveTo(-0.5, -0.66, -0.3, -0.56);
stockingShape.lineTo(-0.18, -0.48);

[[-1.4, "#9d1428"], [0, "#17603c"], [1.4, "#9d1428"]].forEach(([x, color]) => {
  const geometry = new THREE.ExtrudeGeometry(stockingShape, { depth: 0.08, bevelThickness: 0.04, bevelSize: 0.03 });
  add(hearth, geometry, mat(color, { roughness: 1 }), x, 2.62, 0.68);
  box(hearth, 0.46, 0.18, 0.18, "#e9e0d0", x, 2.6, 0.73);
});

needles(hearth, 900, dummy => {
  const x = rand(-2.3, 2.3);
  dummy.position.set(x, 3.0 + rand(-0.08, 0.1), rand(0.35, 0.65));
  dummy.rotation.set(rand(-0.6, 0.6), rand(-3, 3), Math.PI / 2 + rand(-0.9, 0.9));
});

const candles = [-1.9, -1.55, 1.55, 1.9].map((x, i) => {
  const height = i === 0 || i === 3 ? 0.4 : 0.6;
  add(hearth, new THREE.CylinderGeometry(0.08, 0.08, height, 16), mat("#f3e7cf"), x, 2.95 + height / 2, 0);
  return halo(hearth, "#ffc65c", 0.35, x, 3.06 + height, 0);
});

const fireLight = new THREE.PointLight("#ff7b24", 2.4, 14, 1.5);
fireLight.position.set(0, 1, 0.8);
hearth.add(fireLight);

/* Window with falling snow */
const windowGroup = new THREE.Group();
scene.add(windowGroup);
add(windowGroup, new THREE.PlaneGeometry(2.6, 2.4), new THREE.MeshBasicMaterial({ color: "#14294f", fog: false }), 0, 5.4, -3.97);
add(windowGroup, new THREE.CircleGeometry(0.24, 32), new THREE.MeshBasicMaterial({ color: "#fff3c4" }), 0.65, 6.05, -3.95);
halo(windowGroup, "#fff3c4", 1.2, 0.65, 6.05, -3.93, 0.5);
const snowfall = points(windowGroup, 160, 0.09, "#ffffff", () => [rand(-1.25, 1.25), rand(4.25, 6.55), -3.9]);

[[0, 6.65, 2.85, 0.18], [0, 4.15, 3.0, 0.2], [0, 5.4, 2.6, 0.07], [-1.35, 5.4, 0.18, 2.5], [1.35, 5.4, 0.18, 2.5], [0, 5.4, 0.07, 2.4]]
  .forEach(([x, y, w, h]) => box(windowGroup, w, h, 0.2, "#5c3419", x, y, -3.84));
box(windowGroup, 2.9, 0.08, 0.3, "#e8eef5", 0, 4.29, -3.8);

[-1.75, 1.75].forEach(x => {
  for (let i = -2; i <= 2; i++) {
    add(windowGroup, new THREE.CylinderGeometry(0.07, 0.12, 2.8, 10), mat("#7e1022", { roughness: 1 }), x + i * 0.11, 5.4, -3.75);
  }
});

/* Christmas tree */
const tree = new THREE.Group();
scene.add(tree);
add(tree, new THREE.CylinderGeometry(0.5, 0.35, 0.65, 24), mat("#8c6a24", { metalness: 0.4, roughness: 0.4 }), 0, 0.33, 0);
add(tree, new THREE.CylinderGeometry(0.15, 0.22, 4.2, 12), mat("#3b2312"), 0, 2.4, 0);

const treeRadius = t => ((1 - t) * 1.85 + 0.08) * (1 - 0.28 * ((t * 7) % 1));

needles(tree, 5200, dummy => {
  const t = 1 - Math.sqrt(Math.random());
  const angle = rand(0, Math.PI * 2);
  const radius = treeRadius(t) * (0.5 + 0.5 * Math.sqrt(Math.random()));
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;
  const y = 0.85 + t * 4.7;
  dummy.position.set(x, y, z);
  dummy.lookAt(x * 2, y - 0.4, z * 2);
  dummy.rotateX(Math.PI / 2);
});

for (let i = 0; i < 42; i++) {
  const t = (i / 42) * 0.88 + 0.02;
  const angle = i * 2.4;
  const radius = treeRadius(t) + 0.08;
  add(tree, new THREE.SphereGeometry(0.12, 20, 20), mat(pick(["#c4162f", "#e0b13e", "#d9dde6", "#1f5fa8"]), { metalness: 0.5, roughness: 0.18 }),
    Math.cos(angle) * radius, 0.85 + t * 4.7, Math.sin(angle) * radius);
}

const fairyLights = [];
for (let i = 0; i < 90; i++) {
  const t = (i / 90) * 0.94;
  const angle = t * Math.PI * 14;
  const radius = treeRadius(t) + 0.12;
  fairyLights.push(halo(tree, "#ffd77a", 0.2, Math.cos(angle) * radius, 0.95 + t * 4.7, Math.sin(angle) * radius));
}

const starShape = new THREE.Shape();
for (let i = 0; i < 10; i++) {
  const angle = Math.PI / 2 + (i * Math.PI) / 5;
  const radius = i % 2 ? 0.15 : 0.36;
  starShape[i ? "lineTo" : "moveTo"](Math.cos(angle) * radius, Math.sin(angle) * radius);
}
add(tree, new THREE.ExtrudeGeometry(starShape, { depth: 0.08, bevelThickness: 0.04, bevelSize: 0.03 }),
  mat("#ffd45c", { emissive: "#b8860b", metalness: 0.6, roughness: 0.3 }), 0, 5.85, -0.04);
const starGlow = halo(tree, "#ffdf7e", 1.6, 0, 5.85, 0.15, 0.7);

const treeLight = new THREE.PointLight("#ffd08a", 1.1, 9, 1.5);
treeLight.position.set(0, 3, 2.2);
tree.add(treeLight);

/* Presents */
function present(parent, x, z, w, h, d, color, ribbon, turn) {
  const gift = new THREE.Group();
  gift.position.set(x, 0, z);
  gift.rotation.y = turn;
  box(gift, w, h, d, color, 0, h / 2, 0);
  box(gift, w * 0.16, h + 0.02, d + 0.02, ribbon, 0, h / 2, 0);
  box(gift, w + 0.02, h + 0.02, d * 0.16, ribbon, 0, h / 2, 0);
  [-1, 1].forEach(side => {
    const bow = add(gift, new THREE.TorusGeometry(0.11, 0.035, 10, 24), mat(ribbon), side * 0.1, h + 0.08, 0);
    bow.rotation.y = side * 0.5;
  });
  parent.add(gift);
}

present(tree, -1.15, 1.7, 0.85, 0.65, 0.75, "#a3132b", "#e0b13e", 0.4);
present(tree, -0.1, 2.15, 0.6, 0.4, 0.55, "#e0b13e", "#a3132b", -0.3);
present(tree, 0.95, 1.8, 0.95, 0.5, 0.7, "#1d4f8c", "#e9e0d0", -0.5);

/* Lights and magic dust */
scene.add(new THREE.HemisphereLight("#ffd9b0", "#1a0d08", 0.45));

const mainLight = new THREE.DirectionalLight("#ffe3c0", 0.45);
mainLight.position.set(3, 9, 8);
mainLight.castShadow = true;
mainLight.shadow.mapSize.set(2048, 2048);
Object.assign(mainLight.shadow.camera, { left: -12, right: 12, top: 10, bottom: -6 });
scene.add(mainLight);

const magic = points(scene, 140, 0.09, "#ffe3a0", () => [rand(-10, 10), rand(0.3, 8), rand(-3, 3)]);

/* Layout and animation */
const mouse = { x: 0, y: 0 };
window.addEventListener("mousemove", e => {
  mouse.x = e.clientX / window.innerWidth - 0.5;
  mouse.y = e.clientY / window.innerHeight - 0.5;
});

function resize() {
  const aspect = window.innerWidth / window.innerHeight;
  const spread = Math.min(1, Math.max(0.5, aspect / 1.85));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  hearth.position.set(-6.2 * spread, 0, -3.1);
  windowGroup.position.x = -6.2 * spread;
  tree.position.set(6.2 * spread, 0, -1.6);
}

function drift(cloud, speed, bottom, top) {
  const position = cloud.geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    let y = position.getY(i) + speed * (0.5 + (i % 5) / 5);
    if (y > top) y = bottom;
    if (y < bottom) y = top;
    position.setY(i, y);
  }
  position.needsUpdate = true;
}

function animate(ms) {
  const t = ms / 1000;
  const flicker = Math.sin(t * 11) * 0.18 + Math.sin(t * 23) * 0.12;

  fireLight.intensity = 2.4 + flicker;
  flames.forEach((flame, i) => {
    const wave = Math.sin(t * (7 + i) + i * 2);
    flame.scale.set(0.65 + wave * 0.08, 1.05 + wave * 0.25, 1);
    flame.position.y = 0.72 + wave * 0.06;
  });
  candles.forEach((candle, i) => candle.scale.setScalar(0.33 + Math.sin(t * 9 + i) * 0.04));
  fairyLights.forEach((light, i) => light.material.opacity = 0.55 + Math.sin(t * 2.5 + i * 1.7) * 0.4);
  starGlow.scale.setScalar(1.6 + Math.sin(t * 2) * 0.25);

  drift(embers, 0.012, 0.3, 1.8);
  drift(snowfall, -0.006, 4.25, 6.55);
  drift(magic, 0.004, 0.3, 8);

  camera.position.set(mouse.x * 0.9, 3.9 - mouse.y * 0.4, 12);
  camera.lookAt(0, 2.9, -1);
  if (window.cinematic) window.cinematic(ms);
  renderer.render(scene, camera);
  if (window.drawHands) window.drawHands();
  requestAnimationFrame(animate);
}

window.addEventListener("resize", resize);
resize();
requestAnimationFrame(animate);