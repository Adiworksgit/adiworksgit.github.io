// Cinematic 3D intro: a camera "records" a dark desk, the laptop lid opens,
// the black leopard roars on its screen, the camera pushes into the screen,
// then the portfolio takes over.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const easeIO = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const seg = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const lerp = (a, b, k) => a + (b - a) * k;

export function runCine({ container, video, onRoarStart, onDone }) {
  const W = () => container.clientWidth, H = () => container.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setSize(W(), H());
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.domElement.className = "cine-gl";
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050102);
  scene.fog = new THREE.FogExp2(0x0a0204, 0.075);

  const camera = new THREE.PerspectiveCamera(36, W() / H(), 0.05, 60);

  /* ---------- room ---------- */
  const deskTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d");
    g.fillStyle = "#140b09"; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 140; i++) { g.strokeStyle = `rgba(${40 + Math.random() * 30},${20 + Math.random() * 12},${14},${0.25 + Math.random() * 0.3})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const y = Math.random() * 512; g.moveTo(0, y); g.bezierCurveTo(170, y + Math.random() * 20 - 10, 340, y + Math.random() * 20 - 10, 512, y + Math.random() * 16 - 8); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.6), new THREE.MeshStandardMaterial({ map: deskTex, roughness: 0.55, metalness: 0.1 }));
  desk.rotation.x = -Math.PI / 2; desk.position.z = -0.45; desk.receiveShadow = true; scene.add(desk);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(14, 0.12, 0.06), new THREE.MeshStandardMaterial({ color: 0x0e0706, roughness: 0.7 })); edge.position.set(0, -0.06, 1.35); scene.add(edge);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(20, 10), new THREE.MeshStandardMaterial({ color: 0x0b0405, roughness: 1 }));
  wall.position.set(0, 3, -2.6); scene.add(wall);

  // red neon strip on the wall + its glow
  const neon = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.8, 0.035), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.18, 0.22) }));
  neon.position.set(-1.9, 1.3, -2.5); scene.add(neon);
  const neon2 = neon.clone(); neon2.position.set(2.2, 1.0, -2.5); neon2.scale.y = 0.7; scene.add(neon2);
  const neonLight = new THREE.PointLight(0xff1a24, 6, 6, 1.6); neonLight.position.set(-1.9, 1.3, -2.2); scene.add(neonLight);
  const neonLight2 = new THREE.PointLight(0xff1a24, 3, 5, 1.6); neonLight2.position.set(2.2, 1.0, -2.2); scene.add(neonLight2);

  // small props: mug + notebook silhouettes for depth
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.24, 32), new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.35, metalness: 0.2 }));
  mug.position.set(1.35, 0.12, 0.25); mug.castShadow = true; scene.add(mug);
  const book = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 0.95), new THREE.MeshStandardMaterial({ color: 0x2a0709, roughness: 0.8 }));
  book.position.set(-1.45, 0.025, 0.15); book.rotation.y = 0.35; book.castShadow = true; scene.add(book);

  /* ---------- laptop ---------- */
  const alu = new THREE.MeshStandardMaterial({ color: 0x2b2c30, roughness: 0.32, metalness: 0.85 });
  const laptop = new THREE.Group(); scene.add(laptop);
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 1.0), alu); base.position.y = 0.025; base.castShadow = true; base.receiveShadow = true; laptop.add(base);
  const kbTex = (() => {
    const c = document.createElement("canvas"); c.width = 1024; c.height = 680; const g = c.getContext("2d");
    g.fillStyle = "#1d1e21"; g.fillRect(0, 0, 1024, 680);
    const rows = [14, 14, 13, 12, 11]; let y = 40;
    rows.forEach((n, r) => { const w = 880 / n; for (let i = 0; i < n; i++) { g.fillStyle = "#0d0d0f"; g.fillRect(72 + i * w + 4 + r * 8, y, w - 8, 52); g.fillStyle = "rgba(229,20,27,.55)"; g.fillRect(72 + i * w + 4 + r * 8, y + 50, w - 8, 2); } y += 62; });
    g.fillStyle = "#0d0d0f"; g.fillRect(300, y, 420, 52);
    g.fillStyle = "#16171a"; g.fillRect(352, 440, 320, 200); g.strokeStyle = "#2a2b2f"; g.strokeRect(352, 440, 320, 200);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.94), new THREE.MeshStandardMaterial({ map: kbTex, roughness: 0.6, metalness: 0.3, emissive: 0x2a0204, emissiveIntensity: 0.4 }));
  deck.rotation.x = -Math.PI / 2; deck.position.y = 0.0505; laptop.add(deck);

  const lid = new THREE.Group(); lid.position.set(0, 0.05, -0.5); laptop.add(lid);
  const lidShell = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.98, 0.03), alu); lidShell.position.set(0, 0.49, -0.015); lidShell.castShadow = true; lid.add(lidShell);
  const bezel = new THREE.Mesh(new THREE.PlaneGeometry(1.46, 0.94), new THREE.MeshBasicMaterial({ color: 0x050505 })); bezel.position.set(0, 0.49, 0.0011); lid.add(bezel);

  // boot screen texture (name on black) shown before the video starts
  const bootTex = (() => {
    const c = document.createElement("canvas"); c.width = 1280; c.height = 800; const g = c.getContext("2d");
    const grd = g.createRadialGradient(640, 400, 40, 640, 400, 700); grd.addColorStop(0, "#3a0306"); grd.addColorStop(1, "#050001");
    g.fillStyle = grd; g.fillRect(0, 0, 1280, 800);
    g.fillStyle = "#fff"; g.font = "300 118px Oswald, 'Arial Narrow', sans-serif"; g.textAlign = "center"; g.fillText("ADITYA TIWARI", 640, 410);
    g.fillStyle = "#ff3b40"; g.font = "400 30px Oswald, 'Arial Narrow', sans-serif"; g.fillText("V I D E O   E D I T O R   ·   M O T I O N   D E S I G N E R", 640, 480);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const edCan = document.createElement("canvas"); edCan.width = 1280; edCan.height = 800; const eg = edCan.getContext("2d");
  const edTex = new THREE.CanvasTexture(edCan); edTex.colorSpace = THREE.SRGBColorSpace;
  const poster = new Image(); poster.src = "intro/leopard.jpg";
  const clips = []; for (let tr = 0; tr < 4; tr++) { let x = 20; while (x < 1260) { const w = 60 + Math.random() * 190; clips.push({ tr, x, w: Math.min(w, 1260 - x), c: ["#7a1016", "#b3141c", "#3a3d46", "#1f6f8b"][tr] }); x += w + 6; } }
  const drawEditor = (t) => {
    eg.fillStyle = "#0c0c0e"; eg.fillRect(0, 0, 1280, 800);
    eg.fillStyle = "#151519"; eg.fillRect(0, 0, 1280, 34); eg.fillStyle = "#8d8f98"; eg.font = "16px sans-serif"; eg.fillText("Edit  ·  Color  ·  Fairlight  ·  Deliver", 20, 23); eg.fillStyle = "#ff3b40"; eg.fillText("LEOPARD_INTRO_v3", 1050, 23);
    // viewer
    eg.fillStyle = "#000"; eg.fillRect(250, 50, 780, 430);
    if (poster.complete && poster.naturalWidth) { eg.globalAlpha = 0.85; eg.drawImage(poster, 250, 50, 780, 430); eg.globalAlpha = 1; }
    eg.strokeStyle = "rgba(255,255,255,.18)"; eg.strokeRect(250, 50, 780, 430);
    eg.fillStyle = "#ff3b40"; eg.font = "18px monospace"; const fr = Math.floor(t * 24); eg.fillText("01:00:" + String(Math.floor(fr / 24) % 60).padStart(2, "0") + ":" + String(fr % 24).padStart(2, "0"), 560, 505);
    // side panels
    eg.fillStyle = "#121216"; eg.fillRect(10, 50, 225, 430); eg.fillRect(1045, 50, 225, 430);
    for (let i = 0; i < 6; i++) { eg.fillStyle = i === 2 ? "#5a0a0e" : "#1b1b21"; eg.fillRect(20, 62 + i * 66, 205, 56); }
    for (let i = 0; i < 3; i++) { eg.strokeStyle = "#2a2a31"; eg.beginPath(); eg.arc(1157, 140 + i * 120, 44, 0, Math.PI * 2); eg.stroke(); eg.fillStyle = "#ff3b40"; eg.beginPath(); eg.arc(1157 + Math.cos(t * 2 + i) * 22, 140 + i * 120 + Math.sin(t * 2 + i) * 22, 5, 0, 7); eg.fill(); }
    // timeline
    eg.fillStyle = "#101013"; eg.fillRect(0, 520, 1280, 280);
    for (let i = 0; i < 64; i++) { eg.fillStyle = "#33343b"; eg.fillRect(20 + i * 20, 528, 1, i % 4 ? 6 : 12); }
    clips.forEach((c) => { const y = 556 + c.tr * 52; eg.fillStyle = c.c; eg.fillRect(c.x, y, c.w, 42); eg.fillStyle = "rgba(255,255,255,.12)"; eg.fillRect(c.x, y, c.w, 2); });
    eg.strokeStyle = "rgba(255,90,95,.8)"; eg.beginPath(); for (let x = 20; x < 1260; x += 4) { const a = Math.abs(Math.sin(x * 0.05 + t * 6) * Math.sin(x * 0.013)) * 14; eg.moveTo(x, 748 - a); eg.lineTo(x, 748 + a); } eg.stroke();
    const ph = 20 + ((t * 170) % 1240); eg.fillStyle = "#ff2a32"; eg.fillRect(ph, 520, 2, 280); eg.beginPath(); eg.moveTo(ph - 8, 520); eg.lineTo(ph + 10, 520); eg.lineTo(ph + 1, 532); eg.fill();
    edTex.needsUpdate = true;
  };

  const vTex = new THREE.VideoTexture(video); vTex.colorSpace = THREE.SRGBColorSpace;
  // video is 16:9, screen is 16:10 -> crop sides
  vTex.repeat.set(0.9, 1); vTex.offset.set(0.05, 0);
  const screenMat = new THREE.MeshBasicMaterial({ map: bootTex, color: new THREE.Color(0, 0, 0), toneMapped: false });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.85), screenMat); screen.position.set(0, 0.5, 0.0022); lid.add(screen);
  const glow = new THREE.PointLight(0xff4048, 0, 3.2, 1.8); glow.position.set(0, 0.5, 0.35); lid.add(glow);

  /* ---------- the editor (hooded silhouette, seen from behind) ---------- */
  const hoodie = new THREE.MeshStandardMaterial({ color: 0x0d1120, roughness: 0.95, metalness: 0.0 });
  const skin = new THREE.MeshStandardMaterial({ color: 0x6b4535, roughness: 0.7 });
  const me = new THREE.Group(); scene.add(me);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.62, 0.9, 8, 24), hoodie); torso.scale.set(1.45, 1, 0.78); torso.position.set(0, 0.55, 2.35); torso.rotation.x = -0.12; torso.castShadow = true; me.add(torso);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 24), hoodie); hood.scale.set(1, 1.12, 1.08); hood.position.set(0, 1.78, 2.42); hood.castShadow = true; me.add(hood);
  const hoodRim = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.07, 12, 32, Math.PI * 1.3), hoodie); hoodRim.position.set(0, 1.74, 2.0); hoodRim.rotation.set(0, 0, -Math.PI * 0.15 - Math.PI / 2 + 0.2); me.add(hoodRim);
  const limb = (r) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, 1, 6, 16), hoodie); m.castShadow = true; me.add(m); return m; };
  const up = new THREE.Vector3(0, 1, 0), tmpV = new THREE.Vector3();
  const place = (m, a, b) => { tmpV.subVectors(b, a); const L = tmpV.length(); m.position.addVectors(a, b).multiplyScalar(0.5); m.scale.set(1, Math.max(0.01, L - m.geometry.parameters.radius * 2) , 1); m.quaternion.setFromUnitVectors(up, tmpV.normalize()); };
  const arms = [-1, 1].map((sd) => ({ sd, upper: limb(0.14), fore: limb(0.12), hand: (() => { const h = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), skin); h.scale.set(1.1, 0.55, 1.4); h.castShadow = true; me.add(h); return h; })(), sh: new THREE.Vector3(sd * 0.82, 1.25, 2.2) }));
  const lidTip = new THREE.Vector3(), elbow = new THREE.Vector3(), handP = new THREE.Vector3();
  const backLight = new THREE.SpotLight(0xff2a33, 22, 7, 0.6, 0.9, 1.4); backLight.position.set(0.6, 2.6, 4.2); backLight.target = me; scene.add(backLight);

  /* ---------- lights ---------- */
  scene.add(new THREE.AmbientLight(0x2a0a0c, 0.9)); scene.add(new THREE.HemisphereLight(0x552226, 0x050102, 0.6));
  const key = new THREE.SpotLight(0xffe6dc, 26, 9, 0.42, 0.65, 1.5); key.position.set(1.8, 3.4, 1.6); key.target = laptop; key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; scene.add(key);
  const rim = new THREE.SpotLight(0xff1e28, 40, 8, 0.5, 0.8, 1.4); rim.position.set(-2.2, 1.6, -1.8); rim.target = laptop; scene.add(rim);

  /* ---------- dust in the light ---------- */
  const N = 650, pos = new Float32Array(N * 3), spd = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 5; pos[i * 3 + 1] = Math.random() * 2.6; pos[i * 3 + 2] = (Math.random() - 0.5) * 4; spd[i] = 0.02 + Math.random() * 0.05; }
  const dustG = new THREE.BufferGeometry(); dustG.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const dot = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const dust = new THREE.Points(dustG, new THREE.PointsMaterial({ size: 0.022, map: dot, transparent: true, opacity: 0.55, depthWrite: false, color: 0xffd0c8, blending: THREE.AdditiveBlending }));
  scene.add(dust);

  /* ---------- post: bloom ---------- */
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W(), H()), 0.85, 0.6, 0.82); composer.addPass(bloom);
  composer.addPass(new OutputPass());

  /* ---------- HUD: someone is recording ---------- */
  const hud = document.createElement("div"); hud.className = "cine-hud";
  hud.innerHTML = '<i class="c tl"></i><i class="c tr"></i><i class="c bl"></i><i class="c br"></i>'
    + '<span class="rec"><b></b>REC</span><span class="tc">00:00:00:00</span>'
    + '<span class="meta">ISO 800 · 24 FPS · 1/50 · 4500K</span><span class="bat"><i></i></span>'
    + '<span class="focus"></span><span class="lens">35mm · f/1.8</span>';
  container.appendChild(hud);
  const flash = document.createElement("div"); flash.className = "cine-flash"; container.appendChild(flash);
  const bars = document.createElement("div"); bars.className = "cine-bars"; container.appendChild(bars);
  const cut = document.createElement("div"); cut.className = "cine-cut"; container.appendChild(cut);
  const tcEl = hud.querySelector(".tc");

  /* ---------- shots ---------- */
  const look = new THREE.Vector3();
  const screenWorld = new THREE.Vector3(), screenN = new THREE.Vector3(), q = new THREE.Quaternion();
  const OPEN = -0.27, CLOSED = Math.PI / 2 - 0.01;
  lid.rotation.x = CLOSED;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // A: wide, handheld, someone recording him at the desk (from behind)
  // B: low side close-up as his hands lift the lid
  // C: over-the-shoulder close-up, he is editing on the timeline
  // D: the leopard plays, camera pushes into the screen
  const SH = [
    { a: 0.0, b: 2.0, p0: V(4.4, 3.3, 6.0), p1: V(3.5, 2.8, 4.9), l0: V(0, 0.7, 0.8), l1: V(0, 0.6, 0.4) },
    { a: 2.0, b: 3.7, p0: V(2.5, 0.55, -1.25), p1: V(2.1, 0.62, -1.0), l0: V(0, 0.3, 0.35), l1: V(0, 0.42, 0.2) },
    { a: 3.7, b: 5.1, p0: V(1.25, 2.15, 3.0), p1: V(0.95, 1.9, 2.55), l0: V(0, 0.75, -0.6), l1: V(0, 0.65, -0.65) },
    { a: 5.1, b: 8.0, p0: V(0.95, 1.9, 2.55), p1: V(0.95, 1.9, 2.55), l0: V(0, 0.65, -0.65), l1: V(0, 0.65, -0.65) }
  ];
  const T_OPEN = 2.15, T_OPEN_END = 3.45, T_EDIT = 3.5, T_VIDEO = 5.1, T_PUSH = 5.3, T_PUSH_END = 7.5, T_END = 8.0;

  let t0 = performance.now(), raf = 0, videoStarted = false, done = false, roared = false, lastShot = -1;

  const resize = () => { renderer.setSize(W(), H()); composer.setSize(W(), H()); camera.aspect = W() / H(); camera.updateProjectionMatrix(); };
  addEventListener("resize", resize);

  const finish = () => {
    if (done) return; done = true;
    cancelAnimationFrame(raf); removeEventListener("resize", resize);
    onDone && onDone();
    setTimeout(() => { try { renderer.dispose(); renderer.forceContextLoss(); } catch (e) {} }, 1500);
  };

  const frame = (now) => {
    const t = (now - t0) / 1000;
    const f = Math.floor(t * 24); tcEl.textContent = "00:00:" + String(Math.floor(f / 24)).padStart(2, "0") + ":" + String(f % 24).padStart(2, "0");

    // lid
    const o = easeIO(seg(t, T_OPEN, T_OPEN_END));
    lid.rotation.x = lerp(CLOSED, OPEN, o);
    lid.updateMatrixWorld(true);

    // screen: boot card -> editing timeline -> leopard video
    if (t >= T_VIDEO && !videoStarted) {
      videoStarted = true; screenMat.map = vTex; screenMat.needsUpdate = true;
      try { video.currentTime = 0; } catch (e) {}
      const p = video.play(); if (p && p.catch) p.catch(() => {});
    } else if (!videoStarted && t >= T_EDIT && screenMat.map !== edTex) { screenMat.map = edTex; screenMat.needsUpdate = true; }
    if (!videoStarted && t >= T_EDIT) drawEditor(t - T_EDIT);
    const bright = videoStarted ? 1 : seg(t, T_OPEN + 0.45, T_OPEN_END) * 0.95;
    screenMat.color.setScalar(bright);
    glow.intensity = 3.2 * bright;
    if (videoStarted && !roared && video.currentTime > 0.9) { roared = true; onRoarStart && onRoarStart(); }

    // arms: reach for the lid, lift it, then type
    lidTip.set(0, 0.97, 0.012); lid.localToWorld(lidTip);
    arms.forEach((A, i) => {
      const rest = V(A.sd * 0.42, 0.11, 0.05 + 0.02 * Math.sin(t * 13 + i * 2));
      const typing = t > T_OPEN_END ? 0.035 * Math.max(0, Math.sin(t * (11 + i * 3) + i)) : 0;
      const onLid = V(lidTip.x + A.sd * 0.45, lidTip.y + 0.06, lidTip.z + 0.05);
      const away = V(A.sd * 0.7, 0.35, 1.25);
      let k;
      if (t < T_OPEN - 0.5) handP.copy(away);
      else if (t < T_OPEN) { k = ease(seg(t, T_OPEN - 0.5, T_OPEN)); handP.lerpVectors(away, onLid, k); }
      else if (t < T_OPEN_END) handP.copy(onLid);
      else { k = ease(seg(t, T_OPEN_END, T_OPEN_END + 0.4)); handP.lerpVectors(onLid, rest, k); handP.y += typing; }
      elbow.addVectors(A.sh, handP).multiplyScalar(0.5); elbow.x += A.sd * 0.32; elbow.y -= 0.32;
      place(A.upper, A.sh, elbow); place(A.fore, elbow, handP);
      A.hand.position.copy(handP); A.hand.lookAt(handP.x, handP.y, handP.z - 1);
    });
    hood.rotation.x = 0.06 * Math.sin(t * 0.8) + (t > T_EDIT ? 0.08 : 0);
    hood.rotation.y = 0.05 * Math.sin(t * 0.5);

    // camera shots (hard cuts) with handheld drift
    let si = SH.findIndex((s) => t >= s.a && t < s.b); if (si < 0) si = SH.length - 1;
    const S = SH[si], k = ease(seg(t, S.a, S.b));
    camera.position.lerpVectors(S.p0, S.p1, k); look.lerpVectors(S.l0, S.l1, k);
    if (si !== lastShot) { lastShot = si; if (si > 0 && si < 3) { flash.style.transition = "none"; cut.style.opacity = "1"; setTimeout(() => (cut.style.opacity = "0"), 60); } }

    screen.getWorldPosition(screenWorld); screenN.set(0, 0, 1).applyQuaternion(screen.getWorldQuaternion(q));
    const pIn = easeIO(seg(t, T_PUSH, T_PUSH_END));
    if (pIn > 0) {
      const dist = 0.85 / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
      camera.position.lerp(screenWorld.clone().addScaledVector(screenN, dist * 0.9), pIn);
      look.lerp(screenWorld, pIn);
    }
    const shake = 1 - pIn;
    camera.position.x += (Math.sin(t * 1.7) * 0.014 + Math.sin(t * 4.3) * 0.005) * shake;
    camera.position.y += (Math.cos(t * 1.3) * 0.012 + Math.sin(t * 5.1) * 0.004) * shake;
    camera.lookAt(look);
    camera.rotation.z += Math.sin(t * 0.9) * 0.012 * shake;

    bloom.strength = 0.7 + 0.45 * bright + 0.7 * seg(t, T_PUSH_END - 0.3, T_END);
    renderer.toneMappingExposure = 1.0 + 0.3 * seg(t, T_PUSH_END - 0.2, T_END);

    const a = dustG.attributes.position.array;
    for (let i = 0; i < N; i++) { a[i * 3 + 1] += spd[i] * 0.016; a[i * 3] += Math.sin(t + i) * 0.0006; if (a[i * 3 + 1] > 2.6) a[i * 3 + 1] = 0; }
    dustG.attributes.position.needsUpdate = true;

    hud.style.opacity = String(1 - seg(t, T_PUSH + 0.2, T_PUSH + 1.2));
    bars.style.opacity = String(1 - seg(t, T_PUSH_END - 0.6, T_END));
    const fl = seg(t, T_END - 0.35, T_END);
    flash.style.opacity = String(fl > 0 ? Math.sin(fl * Math.PI) : 0);
    container.classList.toggle("cine-glitch", t > T_PUSH_END - 0.25 && t < T_END);

    composer.render();
    if (t >= T_END) { finish(); return; }
    raf = requestAnimationFrame(frame);
  };

  // give the video a moment to have a first frame ready
  t0 = performance.now();
  raf = requestAnimationFrame(frame);
  return { skip: () => { try { video.pause(); } catch (e) {} finish(); } };
}
