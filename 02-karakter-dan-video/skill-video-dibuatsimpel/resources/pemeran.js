// Panggung drama: beberapa tokoh, robot AI, benda 3D, dan tiga tempat (kantor, warung, ruang belajar).
// Dipakai adegan yang punya `panggung`. Semua gerak dihitung dari waktu, jadi aman dirender per bagian.
export function buatPanggung(alat) {
  const { THREE, scene, camera, mat, emissiveMat, addBox, addCyl, buildRiggedCharacter, applyPoseAndLipSync } = alat;
  const jepit = (x) => Math.max(0, Math.min(1, x));
  const halus = (x) => { const c = jepit(x); return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2; };
  const pegas = (x) => { const c = jepit(x); return c === 0 ? 0 : 1 + 2.7 * Math.pow(c - 1, 3) + 1.7 * Math.pow(c - 1, 2); };
  const campur = (a, b, t) => a + (b - a) * t;
  const acak = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const akar = new THREE.Group(); akar.visible = false; scene.add(akar);

  function kanvas(w, h, gambar) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    gambar(c.getContext('2d'), w, h);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
    return tx;
  }
  const tempel = (tx, terang = 0.0) => new THREE.MeshStandardMaterial({ map: tx, roughness: 0.7, emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: terang });
  const tulis = (g, teks, x, y, px, warna, rata = 'center') => { g.font = `900 ${px}px Nunito, sans-serif`; g.fillStyle = warna; g.textAlign = rata; g.textBaseline = 'middle'; g.fillText(teks, x, y); };

  // ---------------------------------------------------------------- TOKOH
  const tokoh = {};
  tokoh.dimas = buildRiggedCharacter({ kulit: '#eec39f', rambut: '#1c1b22', rambutTua: '#121117', jaket: '#3b82f6', jaketTua: '#2563eb', kaos: '#dbeafe', celana: '#334155', tas: false, kacamata: 'tipis' });
  {
    const r = tokoh.dimas, tali = mat('#14b8a6', 0.6);
    addBox(r.torso, 0.82, 0.80, 0.51, mat('#4f93f8', 0.6), 0, 0.42, 0);
    addBox(r.torso, 0.05, 0.52, 0.03, tali, -0.10, 0.58, 0.275).rotation.z = 0.22;
    addBox(r.torso, 0.05, 0.52, 0.03, tali, 0.10, 0.58, 0.275).rotation.z = -0.22;
    addBox(r.torso, 0.24, 0.30, 0.04, mat('#ffffff', 0.5), 0, 0.22, 0.285);
    addBox(r.torso, 0.12, 0.12, 0.02, mat('#94a3b8', 0.6), 0, 0.26, 0.31);
    addBox(r.torso, 0.16, 0.03, 0.02, mat('#1e293b', 0.6), 0, 0.14, 0.31);
    addBox(r.headPivot, 0.70, 0.20, 0.16, mat('#1c1b22', 0.74), 0.22, 1.10, 0.53);
    const k = new THREE.Group(); k.position.set(0, -0.72, 0.22); r.rightArmPivot.add(k); r.catatan = k;
    addBox(k, 0.50, 0.62, 0.05, mat('#b45309', 0.7), 0, 0, 0);
    addBox(k, 0.42, 0.52, 0.03, mat('#fef9c3', 0.8), 0, -0.01, 0.035);
    [0.14, 0.03, -0.08].forEach((y, i) => addBox(k, 0.30 - i * 0.05, 0.035, 0.01, mat('#475569', 0.7), -0.02, y, 0.055));
  }
  tokoh.darto = buildRiggedCharacter({ kulit: '#dba67c', rambut: '#aeb4bf', rambutTua: '#8b92a0', jaket: '#f97316', jaketTua: '#ea580c', kaos: '#fb923c', celana: '#57534e', tas: false, kacamata: 'tanpa' });
  {
    const r = tokoh.darto, krem = mat('#fdf3dc', 0.8), kumis = mat('#e5e7eb', 0.8);
    addBox(r.torso, 0.84, 0.82, 0.50, mat('#f97316', 0.6), 0, 0.42, 0);
    addBox(r.torso, 0.62, 0.86, 0.06, krem, 0, 0.26, 0.27);
    addBox(r.torso, 0.07, 0.30, 0.05, krem, -0.24, 0.76, 0.265); addBox(r.torso, 0.07, 0.30, 0.05, krem, 0.24, 0.76, 0.265);
    addBox(r.torso, 0.34, 0.20, 0.04, mat('#14b8a6', 0.6), 0, 0.12, 0.31);
    addBox(r.torso, 0.90, 0.07, 0.54, krem, 0, 0.16, 0);
    addBox(r.headPivot, 0.36, 0.12, 0.09, kumis, -0.17, 0.36, 0.58).rotation.z = 0.16;
    addBox(r.headPivot, 0.36, 0.12, 0.09, kumis, 0.17, 0.36, 0.58).rotation.z = -0.16;
    // Peci rajut sederhana warna tosca tua
    addBox(r.headPivot, 1.46, 0.34, 1.22, mat('#0f766e', 0.85), 0, 1.36, -0.01);
    addBox(r.headPivot, 1.49, 0.08, 1.25, mat('#5eead4', 0.8), 0, 1.24, -0.01);
  }
  tokoh.rara = buildRiggedCharacter({ kulit: '#f6cfae', rambut: '#f472a8', rambutTua: '#6b3f2a', jaket: '#c4b5fd', jaketTua: '#a78bfa', kaos: '#ddd6fe', celana: '#1e2a4a', tas: false, kacamata: 'tanpa', hijab: true });
  {
    const r = tokoh.rara, kain = mat('#f782b0', 0.85), kainTua = mat('#e75f97', 0.85);
    addBox(r.torso, 0.84, 0.84, 0.52, mat('#c4b5fd', 0.65), 0, 0.42, 0);
    addBox(r.headPivot, 1.52, 0.34, 1.26, kain, 0, 1.20, -0.02);
    addBox(r.headPivot, 1.52, 1.30, 0.34, kainTua, 0, 0.62, -0.50);
    addBox(r.headPivot, 0.22, 1.24, 1.16, kain, -0.68, 0.60, 0.0); addBox(r.headPivot, 0.22, 1.24, 1.16, kain, 0.68, 0.60, 0.0);
    addBox(r.headPivot, 1.50, 0.20, 1.20, kain, 0, 0.00, 0.02);
    addBox(r.headPivot, 1.16, 0.12, 0.10, kainTua, 0, 1.05, 0.56);
    addBox(r.torso, 0.96, 0.34, 0.66, kain, 0, 0.74, 0.02); addBox(r.torso, 0.52, 0.26, 0.60, kainTua, 0, 0.50, 0.05);
    addBox(r.bodyWrap, 0.84, 0.52, 0.58, mat('#24345c', 0.8), 0, 0.72, 0);
    const b = new THREE.Group(); b.position.set(0.0, -0.66, 0.24); r.leftArmPivot.add(b); r.buku = b;
    addBox(b, 0.52, 0.64, 0.12, mat('#16a34a', 0.6), 0, 0, 0); addBox(b, 0.48, 0.60, 0.09, mat('#ffffff', 0.8), 0.03, 0, 0);
    addBox(b, 0.30, 0.10, 0.02, mat('#fde047', 0.6), 0, 0.14, 0.065);
  }
  Object.values(tokoh).forEach((r) => { r.root.visible = false; akar.add(r.root); });

  // ---------------------------------------------------------------- ROBOT AI
  function buatRobot() {
    const root = new THREE.Group(), wrap = new THREE.Group(); root.add(wrap);
    const m = {
      badan: new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.12 }), aksen: new THREE.MeshStandardMaterial({ roughness: 0.35 }),
      mata: new THREE.MeshStandardMaterial({ roughness: 0.3 }), layar: mat('#0b1326', 0.2, 0.25), sendi: mat('#64748b', 0.5, 0.2)
    };
    const kepala = new THREE.Group(); kepala.position.y = 0.92; wrap.add(kepala);
    addBox(kepala, 1.30, 0.96, 0.86, m.badan, 0, 0, 0); addBox(kepala, 1.16, 1.06, 0.76, m.badan, 0, 0, 0);
    addBox(kepala, 1.08, 0.70, 0.06, m.layar, 0, 0, 0.43);
    addBox(kepala, 0.14, 0.44, 0.40, m.aksen, -0.71, 0, 0); addBox(kepala, 0.14, 0.44, 0.40, m.aksen, 0.71, 0, 0);
    addCyl(kepala, 0.035, 0.035, 0.26, m.sendi, 0, 0.64, 0, 12);
    const bola = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 16), m.aksen); bola.position.y = 0.82; kepala.add(bola);
    const datar = new THREE.Group(), senang = new THREE.Group(), kedip = new THREE.Group(); kepala.add(datar, senang, kedip);
    [-0.26, 0.26].forEach((x) => {
      addBox(datar, 0.22, 0.07, 0.03, m.mata, x, 0.05, 0.47, false, false);
      const a = addBox(senang, 0.20, 0.075, 0.03, m.mata, x - 0.065, 0.06, 0.47, false, false), b = addBox(senang, 0.20, 0.075, 0.03, m.mata, x + 0.065, 0.06, 0.47, false, false);
      a.rotation.z = 0.75; b.rotation.z = -0.75;
      addBox(kedip, 0.20, 0.03, 0.03, m.mata, x, 0.05, 0.47, false, false);
    });
    const mulutLurus = addBox(kepala, 0.24, 0.045, 0.03, m.mata, 0, -0.19, 0.47, false, false);
    const mulutSenyum = new THREE.Group(); kepala.add(mulutSenyum);
    addBox(mulutSenyum, 0.26, 0.05, 0.03, m.mata, 0, -0.21, 0.47, false, false);
    addBox(mulutSenyum, 0.05, 0.07, 0.03, m.mata, -0.15, -0.17, 0.47, false, false); addBox(mulutSenyum, 0.05, 0.07, 0.03, m.mata, 0.15, -0.17, 0.47, false, false);
    addBox(wrap, 0.78, 0.60, 0.54, m.badan, 0, 0.06, 0); addBox(wrap, 0.34, 0.24, 0.05, m.aksen, 0, 0.10, 0.28);
    addCyl(wrap, 0.24, 0.10, 0.22, m.sendi, 0, -0.34, 0, 20);
    const jet = addCyl(wrap, 0.12, 0.02, 0.26, m.aksen, 0, -0.56, 0, 16, false, false);
    const lengan = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s * 0.48, 0.24, 0); wrap.add(p); addBox(p, 0.16, 0.42, 0.20, m.badan, s * 0.03, -0.16, 0); addBox(p, 0.18, 0.14, 0.22, m.aksen, s * 0.03, -0.40, 0); return p; });

    // Perlengkapan sesuai tugas, muncul setelah robot diatur
    const alatKerja = {};
    const dasi = new THREE.Group(); wrap.add(dasi); alatKerja.notulen = dasi;
    addBox(dasi, 0.16, 0.12, 0.06, mat('#fde047', 0.5), 0, 0.30, 0.31); addBox(dasi, 0.14, 0.34, 0.05, mat('#facc15', 0.5), 0, 0.10, 0.32);
    { const p = new THREE.Group(); p.position.set(0.62, 0.02, 0.32); p.rotation.y = -0.35; dasi.add(p); addBox(p, 0.44, 0.56, 0.05, mat('#0f766e', 0.6)); addBox(p, 0.36, 0.46, 0.02, mat('#ffffff', 0.7), 0, -0.01, 0.035); [0.12, 0, -0.12].forEach((y) => { addBox(p, 0.07, 0.07, 0.02, mat('#22c55e', 0.5), -0.11, y, 0.05); addBox(p, 0.17, 0.035, 0.02, mat('#475569', 0.6), 0.05, y, 0.05); }); }
    const kasir = new THREE.Group(); wrap.add(kasir); alatKerja.kasir = kasir;
    addBox(kasir, 0.60, 0.52, 0.05, mat('#fdf3dc', 0.8), 0, 0.0, 0.30); addBox(kasir, 0.26, 0.14, 0.03, mat('#f97316', 0.6), 0, -0.10, 0.34);
    { const p = new THREE.Group(); p.position.set(0.64, 0.02, 0.34); p.rotation.y = -0.35; kasir.add(p); addBox(p, 0.42, 0.56, 0.09, mat('#1e293b', 0.5)); addBox(p, 0.34, 0.14, 0.02, emissiveMat('#a7f3d0', 0.6), 0, 0.16, 0.055); for (let i = 0; i < 9; i++) addBox(p, 0.08, 0.07, 0.03, mat(i === 8 ? '#f97316' : '#e2e8f0', 0.5), -0.12 + (i % 3) * 0.12, 0.02 - Math.floor(i / 3) * 0.11, 0.055); }
    const tutor = new THREE.Group(); kepala.add(tutor); alatKerja.tutor = tutor;
    addBox(tutor, 0.80, 0.16, 0.66, mat('#1e1b4b', 0.7), 0, 0.60, 0); { const t = addBox(tutor, 1.20, 0.07, 1.00, mat('#312e81', 0.7), 0, 0.71, 0); t.rotation.y = 0.35; }
    addBox(tutor, 0.04, 0.34, 0.04, mat('#fde047', 0.5), 0.52, 0.56, 0.30); addBox(tutor, 0.10, 0.12, 0.10, mat('#facc15', 0.5), 0.52, 0.38, 0.30);
    return { root, wrap, kepala, m, bola, datar, senang, kedip, mulutLurus, mulutSenyum, jet, lengan, alatKerja };
  }
  const W1 = { badan: new THREE.Color('#8b95a5'), badan2: new THREE.Color('#ffffff'), aksen: new THREE.Color('#5b6675'), aksen2: new THREE.Color('#14d3bd'), mata: new THREE.Color('#7f8b9c'), mata2: new THREE.Color('#5ffbe6') };
  /** nyala: 0 = polos (abu-abu, lesu), 1 = sudah diatur (putih, menyala, membawa perlengkapan) */
  function aturRobot(r, { x, y, z = 0, skala, nyala, t, alatKerja = null, putar = 0, hadap = 0, fase = 0, loncat = 0 }) {
    r.root.visible = true; r.root.position.set(x, y + Math.sin(t * 2.6 + fase) * 0.05 + loncat, z); r.root.scale.setScalar(skala); r.root.rotation.y = hadap + putar;
    r.m.badan.color.lerpColors(W1.badan, W1.badan2, nyala); r.m.aksen.color.lerpColors(W1.aksen, W1.aksen2, nyala);
    r.m.aksen.emissive.copy(W1.aksen2); r.m.aksen.emissiveIntensity = nyala * 0.75;
    r.m.mata.color.lerpColors(W1.mata, W1.mata2, nyala); r.m.mata.emissive.copy(r.m.mata.color); r.m.mata.emissiveIntensity = 0.25 + nyala * 1.2;
    const hidup = nyala > 0.5, k = (t + fase) % 2.9 > 2.76;
    r.datar.visible = !hidup && !k; r.senang.visible = hidup && !k; r.kedip.visible = k; r.mulutLurus.visible = !hidup; r.mulutSenyum.visible = hidup;
    r.kepala.rotation.set(hidup ? 0 : 0.10, Math.sin(t * 1.6 + fase) * 0.10, hidup ? Math.sin(t * 3.2 + fase) * 0.07 : 0.10);
    r.jet.scale.y = 0.8 + Math.sin(t * 31 + fase) * 0.22;
    r.lengan[0].rotation.z = hidup ? -0.55 - Math.abs(Math.sin(t * 4)) * 0.5 : -0.05; r.lengan[1].rotation.z = hidup ? 0.35 : 0.05; r.lengan[1].rotation.x = hidup ? -0.6 : 0;
    Object.entries(r.alatKerja).forEach(([n, g]) => { g.visible = hidup && n === alatKerja; });
  }
  const robot = buatRobot(); akar.add(robot.root);
  const pasukan = [0, 1, 2, 3].map(() => { const r = buatRobot(); r.root.visible = false; scene.add(r.root); return r; });

  // Percikan saat robot berubah
  const percik = new THREE.Group(); akar.add(percik);
  const warnaPercik = ['#2dd4bf', '#fde047', '#ffffff', '#fb7185', '#60a5fa'].map((c) => emissiveMat(c, 0.7));
  const serpih = Array.from({ length: 46 }, (_, i) => addBox(percik, 0.09, 0.09, 0.09, warnaPercik[i % 5], 0, 0, 0, false, false));
  function semburkan(x, y, z, p, luas = 1.5) {
    percik.visible = p > 0 && p < 1; if (!percik.visible) return;
    percik.position.set(x, y, z);
    serpih.forEach((s, i) => {
      const a = acak(i) * Math.PI * 2, e = (acak(i + 50) - 0.35) * 2.2, v = luas * (0.5 + acak(i + 90)), q = 1 - Math.pow(1 - p, 3);
      s.position.set(Math.cos(a) * v * q, e * q - p * p * 1.3, Math.sin(a) * v * q * 0.6 + 0.2);
      s.rotation.set(p * 9 * acak(i + 7), p * 11 * acak(i + 13), 0); s.scale.setScalar(Math.max(0.01, 1 - p));
    });
  }

  // ---------------------------------------------------------------- TEMPAT
  const set = {};
  const lantaiDinding = (g, dinding, lantai, garis) => {
    addBox(g, 16, 9, 0.3, mat(dinding, 0.9), 0, 4.4, -3.2, false, true); addBox(g, 16, 0.3, 14, mat(lantai, 0.85), 0, -0.15, 2, false, true);
    addBox(g, 16, 0.28, 0.12, mat(garis, 0.7), 0, 0.14, -3.0, false, true);
  };
  { // Kantor
    const g = set.kantor = new THREE.Group(); lantaiDinding(g, '#a9c6e8', '#6f8fb5', '#ffffff');
    const jendela = tempel(kanvas(1024, 640, (c, w, h) => { const l = c.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#7dc4f7'); l.addColorStop(1, '#e3f4ff'); c.fillStyle = l; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.9)'; [[180, 120, 60], [240, 110, 80], [310, 130, 55], [720, 190, 50], [780, 175, 70]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }); [[0, 330, 130, '#7ea3c9'], [140, 250, 120, '#6b93bd'], [270, 380, 110, '#8fb3d6'], [390, 210, 130, '#5f88b4'], [530, 340, 120, '#7ea3c9'], [660, 280, 140, '#6b93bd'], [810, 230, 110, '#5f88b4'], [930, 360, 120, '#8fb3d6']].forEach(([x, y, b, f]) => { c.fillStyle = f; c.fillRect(x, y, b, h); c.fillStyle = 'rgba(255,255,220,.75)'; for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) if (acak(x + i * 9 + j) > 0.4) c.fillRect(x + 14 + i * 26, y + 20 + j * 44, 14, 20); }); }), 0.35);
    addBox(g, 5.4, 3.3, 0.06, jendela, 0.2, 3.5, -3.02, false, false);
    [-2.55, -0.7, 1.1, 2.95].forEach((x) => addBox(g, 0.10, 3.5, 0.14, mat('#ffffff', 0.6), x, 3.5, -2.98)); [1.8, 3.5, 5.2].forEach((y) => addBox(g, 5.6, 0.10, 0.14, mat('#ffffff', 0.6), 0.2, y, -2.98));
    addBox(g, 6.4, 0.14, 1.2, mat('#f1d9b5', 0.6), 0, 1.22, -2.1); addBox(g, 0.14, 1.2, 1.0, mat('#d6b98d', 0.7), -3.0, 0.6, -2.1); addBox(g, 0.14, 1.2, 1.0, mat('#d6b98d', 0.7), 3.0, 0.6, -2.1);
    [-2.0, 2.0].forEach((x) => { addBox(g, 1.3, 0.80, 0.08, mat('#1e293b', 0.4), x, 1.86, -2.3); addBox(g, 1.18, 0.68, 0.03, emissiveMat('#2dd4bf', 0.35), x, 1.86, -2.245, false, false); addBox(g, 0.12, 0.22, 0.12, mat('#475569', 0.5), x, 1.38, -2.3); });
    ['#fde047', '#fb7185', '#86efac', '#93c5fd', '#fdba74'].forEach((c, i) => addBox(g, 0.34, 0.34, 0.03, mat(c, 0.8), -3.6 + (i % 2) * 0.46, 3.0 + Math.floor(i / 2) * 0.46, -3.0));
    [[-0.5, '#f97316'], [-0.28, '#0ea5e9'], [-0.06, '#22c55e']].forEach(([x, c], i) => addBox(g, 0.17, 0.52 + i * 0.05, 0.42, mat(c, 0.7), x, 1.56, -2.3));
    addCyl(g, 0.26, 0.20, 0.5, mat('#ffffff', 0.6), 3.5, 0.25, -1.9); [[0, 0], [0.24, 0.6], [-0.24, -0.6], [0.1, 1.2]].forEach(([x, r], i) => { const d = addBox(g, 0.20, 0.95, 0.06, mat('#16a34a', 0.7), 3.5 + x, 0.98, -1.9 + i * 0.05); d.rotation.z = -r * 0.7; });
  }
  { // Warung
    const g = set.warung = new THREE.Group(); lantaiDinding(g, '#f7b267', '#b5683a', '#7c3f1d');
    for (let i = 0; i < 12; i++) addBox(g, 0.03, 9, 0.02, mat('#e59a4c', 0.9), -4.4 + i * 0.8, 4.4, -3.03, false, false);
    [1.75, 2.75].forEach((y, b) => {
      addBox(g, 6.6, 0.10, 0.6, mat('#7c3f1d', 0.7), 0, y, -2.7);
      for (let i = 0; i < 15; i++) { const c = ['#ef4444', '#22c55e', '#facc15', '#3b82f6', '#f472b6', '#ffffff', '#14b8a6'][Math.floor(acak(i + b * 20) * 7)], x = -3.05 + i * 0.435, h = 0.36 + acak(i + b * 31) * 0.30; if (acak(i + b * 7) > 0.55) { addCyl(g, 0.14, 0.14, h, mat(c, 0.45), x, y + 0.05 + h / 2, -2.65, 18); addCyl(g, 0.09, 0.09, 0.08, mat('#ffffff', 0.5), x, y + 0.09 + h, -2.65, 14); } else { addBox(g, 0.32, h, 0.26, mat(c, 0.6), x, y + 0.05 + h / 2, -2.65); addBox(g, 0.22, h * 0.4, 0.02, mat('#fff7ed', 0.7), x, y + 0.05 + h / 2, -2.51, false, false); } }
    });
    addBox(g, 3.7, 0.70, 0.10, tempel(kanvas(1024, 190, (c, w, h) => { c.fillStyle = '#0f766e'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fde047'; c.lineWidth = 12; c.strokeRect(14, 14, w - 28, h - 28); tulis(c, 'WARUNG PAK DARTO', w / 2, h / 2 + 4, 92, '#fff7e0'); }), 0.35), 0, 4.05, -2.6);
    for (let i = 0; i < 12; i++) { const s = addBox(g, 0.66, 0.10, 1.5, mat(i % 2 ? '#ffffff' : '#ef4444', 0.7), -3.63 + i * 0.66, 5.95, -2.0); s.rotation.x = 0.42; addBox(g, 0.66, 0.24, 0.06, mat(i % 2 ? '#ffffff' : '#ef4444', 0.7), -3.63 + i * 0.66, 5.56, -1.30); }
    [['#facc15', -3.0], ['#fb923c', -2.6], ['#84cc16', 2.7], ['#f43f5e', 3.1]].forEach(([c, x], i) => { addCyl(g, 0.17, 0.17, 0.44, new THREE.MeshStandardMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.45, roughness: 0.1 }), x, 1.4, -1.6, 20); addCyl(g, 0.15, 0.15, 0.28, mat(c, 0.7), x, 1.33, -1.6, 18); addCyl(g, 0.18, 0.18, 0.08, mat('#dc2626', 0.5), x, 1.66, -1.6, 18); });
    [-2.8, 2.8].forEach((x) => { addBox(g, 1.6, 1.12, 0.8, mat('#9a5a2c', 0.75), x, 0.56, -1.6); addBox(g, 1.74, 0.10, 0.94, mat('#d8955a', 0.6), x, 1.14, -1.6); });
  }
  { // Ruang belajar
    const g = set.belajar = new THREE.Group(); lantaiDinding(g, '#b9a7f0', '#7d6bc0', '#ffffff');
    addBox(g, 5.2, 3.0, 0.12, mat('#8a5a34', 0.7), 0, 3.6, -3.0);
    addBox(g, 4.95, 2.75, 0.08, tempel(kanvas(1024, 570, (c, w, h) => {
      c.fillStyle = '#14532d'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 7; c.lineJoin = 'round';
      tulis(c, 'FOTOSINTESIS', w / 2, 62, 62, '#fef9c3');
      c.beginPath(); c.moveTo(300, 420); c.quadraticCurveTo(330, 170, 610, 190); c.quadraticCurveTo(590, 450, 300, 420); c.moveTo(250, 470); c.lineTo(560, 235); c.stroke();
      c.beginPath(); c.arc(150, 170, 52, 0, 7); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.moveTo(150 + Math.cos(a) * 68, 170 + Math.sin(a) * 68); c.lineTo(150 + Math.cos(a) * 92, 170 + Math.sin(a) * 92); } c.stroke();
      c.setLineDash([16, 12]); c.beginPath(); c.moveTo(235, 220); c.lineTo(330, 290); c.moveTo(620, 300); c.lineTo(740, 270); c.stroke(); c.setLineDash([]);
      tulis(c, 'cahaya', 150, 300, 40, '#fde047'); tulis(c, 'air', 230, 520, 40, '#93c5fd'); tulis(c, 'gula', 830, 260, 46, '#fda4af'); tulis(c, 'oksigen', 830, 340, 46, '#a7f3d0');
    }), 0.25), 0, 3.6, -2.93, false, false);
    [-3.4, 3.4].forEach((x, k) => { addBox(g, 1.3, 4.6, 0.6, mat('#ede9fe', 0.7), x, 2.3, -2.7); [0.6, 1.6, 2.6, 3.6].forEach((y, b) => { for (let i = 0; i < 6; i++) { const h = 0.52 + acak(i + b * 9 + k * 40) * 0.24; addBox(g, 0.14, h, 0.36, mat(['#f472b6', '#38bdf8', '#facc15', '#34d399', '#fb923c', '#818cf8'][Math.floor(acak(i * 3 + b + k * 17) * 6)], 0.7), x - 0.46 + i * 0.18, y + h / 2, -2.42); } }); });
    addBox(g, 6.0, 0.14, 1.1, mat('#fdf3dc', 0.6), 0, 1.2, -1.95); addBox(g, 0.14, 1.2, 0.9, mat('#dccfae', 0.7), -2.7, 0.6, -1.95); addBox(g, 0.14, 1.2, 0.9, mat('#dccfae', 0.7), 2.7, 0.6, -1.95);
    ['#ef4444', '#3b82f6', '#facc15'].forEach((c, i) => addBox(g, 0.9 - i * 0.08, 0.15, 0.6, mat(c, 0.7), -1.9 + i * 0.04, 1.35 + i * 0.15, -1.95).rotation.y = i * 0.14);
    addCyl(g, 0.15, 0.13, 0.36, mat('#f472b6', 0.6), 1.7, 1.45, -1.95); [['#fde047', -0.05, 0.12], ['#38bdf8', 0.05, -0.12], ['#22c55e', 0, 0]].forEach(([c, x, r]) => { addBox(g, 0.05, 0.46, 0.05, mat(c, 0.6), 1.7 + x, 1.76, -1.95).rotation.z = r; });
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.32, 28, 20), mat('#38bdf8', 0.4)); globe.position.set(2.35, 1.72, -1.95); g.add(globe); addBox(g, 0.30, 0.22, 0.30, mat('#22c55e', 0.6), 2.28, 1.80, -1.78); addCyl(g, 0.18, 0.22, 0.10, mat('#7c3aed', 0.5), 2.35, 1.32, -1.95);
  }
  { // Panggung polos berwarna untuk penjelasan dan ajakan
    const g = set.panggung = new THREE.Group();
    addBox(g, 18, 12, 0.3, mat('#0d9f8f', 0.95), 0, 5, -4.4, false, true); addBox(g, 18, 0.3, 16, mat('#0c8c7e', 0.9), 0, -0.45, 2, false, true);
    [[2.5, '#12b5a3', -4.2], [1.75, '#2dd4bf', -4.15]].forEach(([r, c, z]) => { const o = addCyl(g, r, r, 0.06, mat(c, 0.9), 0, 2.4, z, 64, false, true); o.rotation.x = Math.PI / 2; });
    addCyl(g, 2.4, 2.5, 0.20, mat('#0f172a', 0.6), 0, -0.20, 0, 64); addCyl(g, 2.2, 2.3, 0.10, mat('#fde047', 0.6), 0, -0.06, 0, 64);
    g.melayang = Array.from({ length: 14 }, (_, i) => { const o = addBox(g, 0.26, 0.26, 0.26, mat(['#fde047', '#ffffff', '#5eead4', '#fb7185'][i % 4], 0.5), (acak(i + 3) - 0.5) * 6.4, 0.8 + acak(i + 21) * 5.2, -2.6 - acak(i + 41) * 1.2); return o; });
  }
  Object.values(set).forEach((g) => { g.visible = false; akar.add(g); });
  const LATAR = { kantor: '#a9c6e8', warung: '#f7b267', belajar: '#b9a7f0', panggung: '#0d9f8f' };

  // ---------------------------------------------------------------- BENDA
  const benda = {};
  const baru = (n) => { const g = benda[n] = new THREE.Group(); g.visible = false; akar.add(g); return g; };
  { const g = baru('nota'); g.lembar = Array.from({ length: 16 }, (_, i) => { const p = new THREE.Group(); g.add(p); addBox(p, 0.38, 0.58, 0.02, mat(i % 3 ? '#ffffff' : '#fef3c7', 0.8)); [0.16, 0.06, -0.04, -0.14].forEach((y, k) => addBox(p, 0.26 - (k % 2) * 0.08, 0.03, 0.01, mat(k === 3 ? '#ef4444' : '#64748b', 0.7), -0.02, y, 0.016, false, false)); return p; }); }
  { const g = baru('daun'); // daun besar di atas kompor: "daun itu seperti dapur"
    const bentuk = new THREE.Shape(); bentuk.moveTo(0, -0.75); bentuk.quadraticCurveTo(0.75, -0.25, 0, 0.85); bentuk.quadraticCurveTo(-0.75, -0.25, 0, -0.75);
    const d = new THREE.Mesh(new THREE.ExtrudeGeometry(bentuk, { depth: 0.10, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }), mat('#22c55e', 0.55)); d.castShadow = true; d.position.y = 0.95; g.add(d);
    addBox(g, 0.05, 1.35, 0.04, mat('#bbf7d0', 0.6), 0, 0.93, 0.15); [[0.16, 1.05, -0.8], [-0.16, 1.05, 0.8], [0.16, 0.72, -0.8], [-0.16, 0.72, 0.8]].forEach(([x, y, r]) => { addBox(g, 0.035, 0.34, 0.03, mat('#bbf7d0', 0.6), x, y, 0.15).rotation.z = r; });
    addCyl(g, 0.46, 0.38, 0.30, mat('#475569', 0.35, 0.4), 0, 0.10, 0.05, 32); addBox(g, 0.40, 0.08, 0.10, mat('#1e293b', 0.5), 0.60, 0.18, 0.05);
    g.api = [-0.22, 0, 0.22].map((x, i) => addCyl(g, 0.0, 0.10, 0.28, emissiveMat(i === 1 ? '#fbbf24' : '#f97316', 1.0), x, -0.18, 0.08, 10, false, false)); addBox(g, 1.05, 0.10, 0.70, mat('#334155', 0.5), 0, -0.36, 0.05); }
  { const g = baru('tanya'); const tx = (w) => new THREE.MeshBasicMaterial({ transparent: true, map: kanvas(256, 256, (c) => { c.lineJoin = 'round'; c.font = '900 230px Nunito'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 26; c.strokeStyle = '#0a1326'; c.strokeText('?', 128, 138); c.fillStyle = w; c.fillText('?', 128, 138); }) }); g.isi = ['#fde047', '#fb7185', '#5eead4'].map((w) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.72), tx(w)); g.add(p); return p; }); }
  { const g = baru('gembok'); addBox(g, 0.90, 0.74, 0.34, mat('#facc15', 0.35, 0.3), 0, 0, 0); const b = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.085, 16, 32, Math.PI), mat('#cbd5e1', 0.25, 0.6)); b.position.y = 0.36; b.castShadow = true; g.add(b); addCyl(g, 0.10, 0.10, 0.04, mat('#0f172a', 0.5), 0, 0.06, 0.18, 24).rotation.x = Math.PI / 2; addBox(g, 0.07, 0.22, 0.04, mat('#0f172a', 0.5), 0, -0.08, 0.18); }
  { const g = baru('kaca'); const l = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.08, 18, 40), mat('#0f172a', 0.4)); l.castShadow = true; g.add(l); const k = addCyl(g, 0.40, 0.40, 0.04, new THREE.MeshStandardMaterial({ color: '#bae6fd', transparent: true, opacity: 0.45, roughness: 0.05 }), 0, 0, 0, 40, false, false); k.rotation.x = Math.PI / 2; const p = addBox(g, 0.15, 0.64, 0.15, mat('#f97316', 0.5), 0.46, -0.58, 0); p.rotation.z = 0.68; const c1 = addBox(g, 0.12, 0.26, 0.06, mat('#22c55e', 0.5), -0.10, -0.05, 0.05), c2 = addBox(g, 0.12, 0.46, 0.06, mat('#22c55e', 0.5), 0.09, 0.03, 0.05); c1.rotation.z = 0.75; c2.rotation.z = -0.65; }
  { const g = baru('gerigi'); const satu = (r, w, n) => { const o = new THREE.Group(); const c = addCyl(o, r, r, 0.22, mat(w, 0.4, 0.2), 0, 0, 0, 40); c.rotation.x = Math.PI / 2; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; const z = addBox(o, 0.17, 0.20, 0.22, mat(w, 0.4, 0.2), Math.cos(a) * (r + 0.05), Math.sin(a) * (r + 0.05), 0); z.rotation.z = a - Math.PI / 2; } const d = addCyl(o, r * 0.42, r * 0.42, 0.24, mat('#0f172a', 0.5), 0, 0, 0, 30); d.rotation.x = Math.PI / 2; g.add(o); return o; }; g.a = satu(0.44, '#fde047', 10); g.b = satu(0.29, '#ffffff', 8); g.b.position.set(0.64, -0.48, 0); }
  { const g = baru('ebook'); // buku e-book gratis
    const sampul = tempel(kanvas(720, 960, (c, w, h) => { const l = c.createLinearGradient(0, 0, w, h); l.addColorStop(0, '#0f766e'); l.addColorStop(1, '#0a1326'); c.fillStyle = l; c.fillRect(0, 0, w, h); c.fillStyle = '#2dd4bf'; c.fillRect(0, 0, 34, h); tulis(c, 'dibuat simpel', w / 2 + 17, 90, 46, '#a7f3d0'); tulis(c, 'PANDUAN', w / 2 + 17, 270, 112, '#ffffff'); tulis(c, 'PROMPTING', w / 2 + 17, 390, 100, '#ffffff'); c.fillStyle = '#fde047'; c.beginPath(); c.roundRect(90, 470, w - 146, 160, 30); c.fill(); tulis(c, 'SIMPEL', w / 2 + 17, 556, 128, '#0a1326'); tulis(c, 'Pekerja · UMKM · Pelajar', w / 2 + 17, 730, 44, '#e2e8f0'); tulis(c, 'E-BOOK GRATIS', w / 2 + 17, 850, 60, '#5eead4'); }), 0.35);
    addBox(g, 1.14, 1.52, 0.05, sampul, 0, 0, 0.12); addBox(g, 1.10, 1.46, 0.18, mat('#ffffff', 0.8), 0.01, 0, 0); addBox(g, 1.14, 1.52, 0.05, mat('#0f766e', 0.6), 0, 0, -0.11); addBox(g, 0.06, 1.52, 0.28, mat('#0d9488', 0.6), -0.56, 0, 0); }
  { const g = baru('telepon'); addBox(g, 0.92, 1.72, 0.12, mat('#0f172a', 0.3, 0.2)); addBox(g, 0.82, 1.58, 0.03, tempel(kanvas(480, 924, (c, w, h) => { c.fillStyle = '#f8fafc'; c.fillRect(0, 0, w, h); c.fillStyle = '#e2e8f0'; c.beginPath(); c.roundRect(28, 60, w - 56, 92, 46); c.fill(); tulis(c, 'lynk.id/dibuatsimpel', w / 2, 107, 38, '#0f172a'); c.fillStyle = '#0f766e'; c.beginPath(); c.roundRect(60, 220, w - 120, 400, 34); c.fill(); tulis(c, 'E-BOOK', w / 2, 350, 74, '#ffffff'); tulis(c, 'GRATIS', w / 2, 450, 84, '#fde047'); c.fillStyle = '#14b8a6'; c.beginPath(); c.roundRect(60, 690, w - 120, 120, 60); c.fill(); tulis(c, 'Ambil', w / 2, 752, 56, '#ffffff'); }), 0.55), 0, 0, 0.055, false, false); }

  const paket = (nama, bg, judul, sorot, kecil) => { // kotak produk
    const g = baru(nama), muka = tempel(kanvas(720, 900, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); tulis(c, 'dibuat simpel', w / 2, 92, 46, '#0a1326'); judul.forEach((x, i) => tulis(c, x, w / 2, 250 + i * 130, 128, '#0a1326')); c.fillStyle = '#0a1326'; c.beginPath(); c.roundRect(60, 480, w - 120, 180, 40); c.fill(); tulis(c, sorot, w / 2, 576, 122, '#ffffff'); tulis(c, kecil, w / 2, 780, 58, '#0a1326'); }));
    addBox(g, 1.24, 1.55, 0.05, muka, 0, 0, 0.24); addBox(g, 1.24, 1.55, 0.44, mat(bg, 0.6), 0, 0, 0); };
  paket('paketAI', '#fde047', ['Customize', 'AI'], '5 asisten', 'tinggal tempel');
  paket('paketExcel', '#fdba74', ['Admin'], 'Beres', 'kas, stok, laporan');
  { const g = baru('laptop'); addBox(g, 1.66, 1.08, 0.06, mat('#1e293b', 0.4, 0.2), 0, 0.10, 0); addBox(g, 1.54, 0.96, 0.02, tempel(kanvas(1000, 624, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#15803d'; c.fillRect(0, 0, w, 104); tulis(c, 'Penjualan', 36, 54, 58, '#ffffff', 'left'); [['Barang', 'Jumlah', true], ['Kaos', '2'], ['Topi', '1'], ['Jaket', '1']].forEach(([a, b, k], i) => { c.fillStyle = k ? '#dcfce7' : i % 2 ? '#fef9c3' : '#ffffff'; c.fillRect(0, 104 + i * 130, w, 130); tulis(c, a, 40, 170 + i * 130, 66, '#0f172a', 'left'); tulis(c, b, w - 60, 170 + i * 130, 66, '#0f172a', 'right'); c.fillStyle = '#cbd5e1'; c.fillRect(0, 104 + i * 130, w, 4); }); }), 0.25), 0, 0.10, 0.04);
    addBox(g, 1.70, 0.07, 0.72, mat('#94a3b8', 0.4, 0.3), 0, -0.48, 0.36); addBox(g, 1.48, 0.02, 0.38, mat('#334155', 0.6), 0, -0.44, 0.30); }

  function aturBenda(b, e, d, t) {
    const g = benda[b.jenis]; if (!g) return; g.visible = true;
    const p = b.lanjut ? 1 : pegas(e / 0.42), x = b.x ?? 0, y = b.y ?? 1.2, z = b.z ?? 0.5, s = b.skala ?? 1;
    g.position.set(x, y + Math.sin(t * 2.4) * 0.05, z); g.scale.setScalar(Math.max(0.001, s * p)); g.rotation.set(0, Math.sin(t * 1.5) * 0.28, Math.sin(t * 2) * 0.04);
    if (b.jenis === 'nota') { g.position.set(x, 0, z); g.scale.setScalar(s); g.rotation.set(0, 0, 0); g.lembar.forEach((l, i) => { const q = b.lanjut ? 1 : jepit((e - i * 0.07) / 0.8), jx = (acak(i) - 0.5) * 2.7, y1 = 0.06 + acak(i + 60) * 0.30; l.visible = q > 0; l.position.set(jx, campur(4.4, y1, q * q), 0.2 + acak(i + 30) * 0.9); l.rotation.set(campur(acak(i) * 5, -1.35, q), campur(acak(i + 9) * 6, (acak(i) - 0.5), q), campur(4, (acak(i + 5) - 0.5) * 2, q)); }); }
    if (b.jenis === 'tanya') { g.rotation.set(0, 0, 0); g.isi.forEach((o, i) => { const q = b.lanjut ? 1 : pegas((e - i * 0.12) / 0.35); o.position.set([-0.55, 0.05, 0.6][i], [0, 0.22, -0.05][i] + Math.sin(t * 4 + i * 2) * 0.07, i * 0.02); o.rotation.z = Math.sin(t * 5 + i) * 0.16; o.scale.setScalar(Math.max(0.001, q)); }); }
    if (b.jenis === 'daun') g.api.forEach((o, i) => { o.scale.y = 0.85 + Math.sin(t * 17 + i * 2) * 0.30; });
    if (b.jenis === 'gerigi') { g.rotation.set(0, 0.25, 0); g.a.rotation.z = t * 1.5; g.b.rotation.z = -t * 1.5 * 10 / 8 + 0.2; }
    if (b.jenis === 'ebook') g.rotation.y = (b.lanjut ? 0 : (1 - halus(e / 0.8)) * -Math.PI * 2) - 0.22 + Math.sin(t * 1.4) * 0.22;
    if (b.jenis === 'laptop') g.rotation.y = -0.22 + Math.sin(t * 1.2) * 0.08;
    if (b.jenis === 'telepon') g.rotation.y = -0.20 + Math.sin(t * 1.4) * 0.16;
  }

  // ---------------------------------------------------------------- GERAK TOKOH
  const TINGGI = 0.72;
  const POSE_LAMA = new Set(['melambai', 'mengangguk', 'loncat', 'menunjuk', 'jalan', 'sedih', 'berkedip', 'diam']);
  function gerak(r, pose, t, mulut, e, bicara) {
    applyPoseAndLipSync(POSE_LAMA.has(pose) ? pose : pose === 'pusing' || pose === 'bingung' ? 'sedih' : pose === 'kaget' || pose === 'girang' ? 'loncat' : 'diam', t, mulut, r);
    if (pose === 'pusing') { r.rightArmPivot.rotation.z = -2.75; r.leftArmPivot.rotation.z = 2.75; r.rightArmPivot.rotation.x = r.leftArmPivot.rotation.x = -0.25; r.headPivot.rotation.z = Math.sin(t * 6) * 0.10; r.headPivot.rotation.x = 0.12; }
    if (pose === 'bingung') { r.leftArmPivot.rotation.z = 2.5 + Math.sin(t * 9) * 0.12; r.rightArmPivot.rotation.z = -0.25; r.headPivot.rotation.z = 0.18; r.headPivot.rotation.x = 0; }
    if (pose === 'kaget') { const q = Math.exp(-e * 4); r.bodyWrap.position.y = Math.sin(jepit(e / 0.35) * Math.PI) * 0.30; r.rightArmPivot.rotation.z = -1.5 - q; r.leftArmPivot.rotation.z = 1.5 + q; r.headPivot.rotation.x = -0.14; r.headPivot.rotation.z = 0; r.eyesHappy.visible = false; r.eyesNormal.visible = true; r.eyesNormal.scale.set(1.25, 1.5, 1); } else r.eyesNormal.scale.set(1, 1, 1);
    if (pose === 'jelas') { const g = Math.sin(t * 3.1); r.rightArmPivot.rotation.z = -0.75 - Math.max(0, g) * 0.55; r.rightArmPivot.rotation.x = -0.75; r.leftArmPivot.rotation.z = 0.55 + Math.max(0, -g) * 0.55; r.leftArmPivot.rotation.x = -0.75; r.headPivot.rotation.y = g * 0.10; }
    if (pose === 'tunjuk_kanan') { r.leftArmPivot.rotation.z = 1.75 + Math.sin(t * 4) * 0.07; r.rightArmPivot.rotation.z = -0.15; r.headPivot.rotation.y = 0.22; }
    if (pose === 'tunjuk_atas') { r.leftArmPivot.rotation.z = 2.75 + Math.sin(t * 5) * 0.08; r.rightArmPivot.rotation.z = -0.35; r.headPivot.rotation.x = -0.12; }
    if (pose === 'angkat') { r.rightArmPivot.rotation.x = -1.35 + Math.sin(t * 3) * 0.06; r.rightArmPivot.rotation.z = -0.10; r.leftArmPivot.rotation.x = -0.35; r.leftArmPivot.rotation.z = 0.3; }
    if (pose === 'lihat') { r.headPivot.rotation.y = 0.30; r.headPivot.rotation.x = -0.05 + Math.sin(t * 2.4) * 0.03; r.rightArmPivot.rotation.z = -0.2; r.leftArmPivot.rotation.z = 0.2; }
    if (bicara) { r.bodyWrap.position.y += mulut * 0.035; r.headPivot.rotation.x -= mulut * 0.07; r.torso.scale.y = 1 + mulut * 0.018; } else r.torso.scale.y = 1;
  }

  const SUSUN = { 1: [0], 2: [-0.70, 0.70], 3: [-1.02, 0, 1.02], 4: [-1.56, -0.52, 0.52, 1.56] };
  const PIKSEL = { dekat: 600, dekat_kartu: 455, dua: 372, dua_kartu: 356, ramai: 252 };

  /** Gambar satu adegan panggung. Mengembalikan false kalau adegannya bukan adegan panggung. */
  function gambar(cur, rigUtama, e, d, t, mulut) {
    const p = cur.panggung; sembunyi();
    if (!p) return false;
    akar.visible = true; const g = set[p.tempat] || set.panggung; g.visible = !p.polos;
    scene.background.set(LATAR[p.tempat] || LATAR.panggung); scene.fog.near = 40; scene.fog.far = 80;
    if (g.melayang) g.melayang.forEach((o, i) => { o.rotation.set(t * 0.5 + i, t * 0.7 + i, 0); o.position.y += 0; });
    const orang = p.pemeran || [], tanpaTempat = orang.filter((o) => o.x == null).length;
    // Sendirian di samping robot atau benda: geser ke kiri supaya tidak saling menutupi
    const adaSamping = orang.some((o) => o.x > 0.3) || (p.benda || []).some((b) => b.x > 0.3);
    const xs = tanpaTempat === 1 && adaSamping ? [-0.68] : SUSUN[tanpaTempat] || [0];
    let ke = 0, pusat = 0;
    orang.forEach((o) => {
      const x0 = o.x ?? xs[ke++], bicara = o.siapa === p.bicara;
      const q = o.masuk ? halus(e / 0.5) : 1, arah = o.masuk === 'kiri' ? -1 : 1, x = o.masuk && o.masuk !== 'atas' ? campur(x0 + arah * 2.6, x0, q) : x0, y = o.masuk === 'atas' ? campur(3.5, 0, 1 - Math.abs(Math.cos(jepit(e / 0.55) * Math.PI * 1.5)) * (1 - jepit(e / 0.55))) : 0;
      if (bicara) pusat = x0;
      if (o.siapa === 'robot' || o.siapa === 'robot2') {
        const berubah = o.mode === 'berubah', eu = Math.max(0, e - (o.tunda || 0)), w = berubah ? halus((eu - 0.12) / 0.75) : o.mode === 'diatur' ? 1 : 0, s = (o.skala ?? 0.62) * (berubah ? 1 + 0.30 * Math.sin(jepit((eu - 0.12) / 0.75) * Math.PI) : 1);
        const naik = berubah ? 0 : Math.max(0, Math.sin(jepit(e / 0.30) * Math.PI)) * (o.lompat ? 0.22 : 0);
        aturRobot(o.siapa === 'robot2' ? pasukan[0] : robot, { x, y: (o.y ?? 0.95) + y, z: o.z ?? 0.15, skala: s, nyala: w, t, alatKerja: o.tugas, putar: berubah ? (1 - w) * -Math.PI * 4 : 0, hadap: (o.hadap ?? (x0 > 0 ? -0.28 : 0.28)), loncat: naik });
        if (berubah) semburkan(x, (o.y ?? 0.95) + 0.5, 0.5, (eu - 0.30) / 1.0);
        return;
      }
      const r = o.siapa === 'aku' ? rigUtama : tokoh[o.siapa]; if (!r) return;
      r.root.visible = true; r.root.position.set(x, y, o.z ?? 0); r.root.scale.setScalar(TINGGI * (o.skala ?? 1));
      const sesama = orang.length > 1 ? -Math.sign(x0 || 0.001) * (bicara ? 0.20 : 0.42) : 0;
      r.root.rotation.y = o.hadap ?? sesama;
      gerak(r, o.masuk && e < 0.5 && o.masuk !== 'atas' ? 'jalan' : o.pose || 'diam', t + (o.siapa === 'aku' ? 0 : 0.7), bicara ? mulut : 0, e, bicara);
      if (r.catatan) r.catatan.visible = o.pegang === 'catatan'; if (r.buku) r.buku.visible = o.pegang === 'buku';
    });
    (p.benda || []).forEach((b) => aturBenda(b, e, d, t));
    if (p.semburat) semburkan(p.semburat.x ?? 0, p.semburat.y ?? 2, 0.6, e / 1.3, 2.4);

    // Adegan lama tanpa kartu: di tengah kalimat kamera berpindah lebih dekat, supaya tidak monoton
    const loncatDekat = !cur.card && d > 2.7 && e > d * 0.52 && p.kamera === 'dua' && !p.tetap ? 1.11 : 1;
    const k = (PIKSEL[p.kamera] || PIKSEL.dua) * loncatDekat, maju = 1 + 0.05 * (e / Math.max(0.5, d)) + 0.06 * Math.exp(-e * 9), ppu = k * maju;
    const dekat = String(p.kamera).startsWith('dekat'), kepala = 3.26 * TINGGI;
    const atas = p.kamera === 'dekat' ? 470 : p.kamera === 'dekat_kartu' ? 760 : null;
    const pandangY = atas ? kepala - (960 - atas) / ppu : (1660 - 960) / ppu;
    const cx = p.fokus ?? (dekat ? pusat : 0), miring = p.sudut ?? 0;
    camera.fov = 30; camera.updateProjectionMatrix();
    const jarak = 960 / (ppu * Math.tan(Math.PI / 12));
    camera.position.set(cx + Math.sin(miring) * jarak + Math.sin(t * 0.9) * 0.03, pandangY + 0.42 + Math.cos(t * 0.7) * 0.02, Math.cos(miring) * jarak);
    camera.lookAt(cx, pandangY, 0);
    return true;
  }

  function sembunyi() {
    akar.visible = false; percik.visible = false; robot.root.visible = false;
    Object.values(set).forEach((g) => { g.visible = false; }); Object.values(benda).forEach((g) => { g.visible = false; });
    Object.values(tokoh).forEach((r) => { r.root.visible = false; }); pasukan.forEach((r) => { r.root.visible = false; });
  }

  /** Pembuka: empat robot, satu menyala tiap kata "AI" diucapkan. */
  function pembukaRobot(t, waktu) {
    const tempat = [[-0.90, 1.92, 0.38], [0.90, 1.92, 0.38], [-0.88, 0.72, 0.42], [0.88, 0.72, 0.42]];
    pasukan.forEach((r, i) => {
      const l = t - (waktu[i] ?? 0.5 + i * 0.3), w = l < 0 ? 0 : jepit(l / 0.10);
      aturRobot(r, { x: tempat[i][0], y: tempat[i][1], z: 0, skala: tempat[i][2] * (1 + (l > 0 ? 0.42 * Math.exp(-l * 6) : 0)), nyala: w, t, putar: l > 0 && l < 0.5 ? Math.sin(l * 25) * 0.5 * Math.exp(-l * 6) : 0, hadap: i % 2 ? -0.3 : 0.3, fase: i * 1.3, loncat: l > 0 ? Math.max(0, Math.sin(jepit(l / 0.35) * Math.PI)) * 0.28 : 0 });
    });
  }
  return { gambar, sembunyi, pembukaRobot };
}
