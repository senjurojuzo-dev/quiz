function confetti(amount) {
  const colors = ["#ff4d5e", "#ffd24d", "#3ddc84", "#4dc3ff", "#ffffff"];
  for (let i = 0; i < amount; i++) {
    const piece = document.createElement("i");
    piece.className = "confetti";
    piece.style.left = `${Math.random() * 100}vw`;
    piece.style.background = colors[i % colors.length];
    document.body.appendChild(piece);
    piece.animate(
      [{ transform: "translate(0, 0) rotate(0)" }, { transform: `translate(${rand(-120, 120)}px, 105vh) rotate(${rand(360, 1080)}deg)` }],
      { duration: rand(1800, 3800), delay: rand(0, 500), easing: "ease-in", fill: "forwards" }
    ).onfinish = () => piece.remove();
  }
}

(() => {
  /* Bunting */
  const bunting = document.createElement("div");
  bunting.className = "bunting";
  [..."MERRY CHRISTMAS"].forEach(letter => {
    const flag = document.createElement("span");
    flag.textContent = letter;
    if (letter === " ") flag.className = "gap";
    bunting.appendChild(flag);
  });
  document.body.appendChild(bunting);

  /* Balloons */
  const clusters = [-1, 1].map(side => {
    const cluster = new THREE.Group();
    [["#d3172f", 0, 0], ["#1c7a4a", 0.65, -0.45], ["#e0b13e", -0.6, -0.55], ["#f1ece2", 0.1, -0.95]].forEach(([color, x, y], i) => {
      const material = mat(color, { roughness: 0.15, metalness: 0.35 });
      add(cluster, new THREE.SphereGeometry(0.42, 28, 28), material, x, y, i * 0.12).scale.y = 1.22;
      add(cluster, new THREE.ConeGeometry(0.08, 0.12, 10), material, x, y - 0.55, i * 0.12);
      box(cluster, 0.012, 1.5, 0.012, "#e9e0d0", x, y - 1.3, i * 0.12);
    });
    cluster.userData.side = side;
    scene.add(cluster);
    return cluster;
  });

  function float(ms) {
    const spread = Math.min(1, Math.max(0.5, window.innerWidth / window.innerHeight / 1.85));
    clusters.forEach((cluster, i) => {
      cluster.position.set(cluster.userData.side * 8.1 * spread, 6.1 + Math.sin(ms / 900 + i * 2) * 0.18, -0.8);
      cluster.rotation.z = Math.sin(ms / 1400 + i) * 0.06;
    });
    requestAnimationFrame(float);
  }
  requestAnimationFrame(float);

  /* Wheel wreath */
  const g = document.getElementById("wreath").getContext("2d");
  const circle = (x, y, r, color) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };

  g.lineCap = "round";
  g.lineWidth = 3;
  for (let i = 0; i < 2600; i++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(298, 332);
    const x = 360 + Math.cos(a) * r;
    const y = 360 + Math.sin(a) * r;
    const lean = a + Math.PI / 2 + rand(-1, 1);
    g.strokeStyle = pick(["#14472f", "#1f6a41", "#2d8653", "#175235"]);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(lean) * 24, y + Math.sin(lean) * 24);
    g.stroke();
  }

  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const x = 360 + Math.cos(a) * 316;
    const y = 360 + Math.sin(a) * 316;
    if (i % 2) {
      [[0, 0], [14, 4], [4, 15]].forEach(([dx, dy]) => circle(x + dx, y + dy, 9, "#d3172f"));
    } else {
      circle(x, y, 15, i % 4 ? "#e0b13e" : "#f1ece2");
      circle(x - 5, y - 5, 4, "#ffffff");
    }
  }

  g.fillStyle = "#d3172f";
  [-1, 1].forEach(side => {
    g.beginPath();
    g.moveTo(360, 676);
    g.quadraticCurveTo(360 + side * 90, 630, 360 + side * 80, 690);
    g.quadraticCurveTo(360 + side * 70, 715, 360, 676);
    g.lineTo(360 + side * 50, 718);
    g.lineTo(360 + side * 22, 718);
    g.fill();
  });
  circle(360, 676, 16, "#a80f24");
})();