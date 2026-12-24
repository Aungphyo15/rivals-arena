import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const socket = io();
const { WEAPON_ORDER, WEAPONS, MODES, MAPS, PLAYER_RADIUS, PLAYER_HEIGHT, CROUCH_HEIGHT } = window.GAME_DATA;
const $ = (id) => document.getElementById(id);

let scene, camera, renderer, clock;
let viewGroup, muzzleFlashMesh, muzzleLight;
let roomCode = "", currentMode = "ffa", currentMapId = "industrial", myId = "";
let locked = false, paused = false, mouseDown = false;
let yaw = 0, pitch = 0, velY = 0, onGround = true, crouching = false;

let jumpsUsed = 0;
let sliding = false;
let slideTime = 0;
let slideDir = new THREE.Vector3();
let pos = new THREE.Vector3(0, 0, 0);
let currentWeapon = "pulse";
let ammo = {};
let reloading = false, reloadEnd = 0, lastShotClient = 0, lastMoveSent = 0;
let recoilOffset = 0, bobPhase = 0, stepTimer = 0;
let sensitivity = 1.0;
let mobileSprint = false;
let activeMap = null;
let doorMeshes = new Map();
let doorStates = {};
let others = new Map();
let effects = [];
let keyState = {};
let weaponModels = {};
let nearestDoorId = null;
let joyVec = { x: 0, y: 0 };
let isMobile = window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
let prevPhase = "";

function makeProceduralTexture(baseHex, accentHex, kind) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#" + baseHex.toString(16).padStart(6, "0");
  ctx.fillRect(0, 0, 256, 256);

  if (kind === "container") {
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    for (let x = 0; x < 256; x += 24) ctx.fillRect(x, 0, 10, 256);
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    for (let x = 10; x < 256; x += 24) ctx.fillRect(x, 0, 6, 256);
    ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 248, 248);
  } else if (kind === "wall" || kind === "platform") {
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 2;
    for (let i = 0; i <= 256; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
    }
    ctx.fillStyle = "rgba(0,0,0,0.14)";
    ctx.fillRect(0, 224, 256, 32);
  } else {
    ctx.strokeStyle = "#" + (accentHex || 0x64748b).toString(16).padStart(6, "0");
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 2;
    for (let i = 0; i <= 256; i += 32) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function buildWeaponBar() {
  const bar = $("weaponBar");
  bar.innerHTML = "";
  WEAPON_ORDER.forEach((id) => {
    const w = WEAPONS[id];
    const btn = document.createElement("button");
    btn.className = "w-btn" + (id === currentWeapon ? " selected" : "");
    btn.dataset.weapon = id;
    btn.textContent = `${w.slot} ${w.shortName}`;
    btn.onclick = () => switchWeapon(id);
    bar.appendChild(btn);
  });
}

function updateAmmoHUD() {
  const w = WEAPONS[currentWeapon];
  const slot = ammo[currentWeapon] || { mag: w.magSize, reserve: w.reserveMax };
  $("weaponName").textContent = w.name.toUpperCase();
  $("ammoMag").textContent = slot.mag;
  $("ammoRes").textContent = slot.reserve;
  $("reloadStatus").textContent = reloading ? "RELOADING..." : (slot.mag === 0 ? "EMPTY - PRESS R" : "READY");
}

function createViewModel(weaponId) {
  const g = new THREE.Group();
  const w = WEAPONS[weaponId];
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.65 });
  const accentMat = new THREE.MeshStandardMaterial({ color: w.color, roughness: 0.35, metalness: 0.4, emissive: w.color, emissiveIntensity: 0.2 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.8 });

  // Arms
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.48), skinMat);
  leftArm.position.set(-0.14, -0.14, -0.18);
  leftArm.rotation.y = -0.35;
  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.45), skinMat);
  rightArm.position.set(0.14, -0.15, -0.05);
  g.add(leftArm, rightArm);

  // Unique weapon silhouettes
  if (weaponId === "pulse" || weaponId === "burst") {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.13, 0.62), darkMat);
    body.position.set(0.04, -0.03, -0.34);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.5), accentMat);
    rail.position.set(0.04, 0.05, -0.32);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 8), darkMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0.04, 0.01, -0.72);
    g.add(body, rail, barrel);
  } else if (weaponId === "shotgun") {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.52), darkMat);
    body.position.set(0.04, -0.04, -0.32);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.22), accentMat);
    pump.position.set(0.04, -0.08, -0.45);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.45, 10), darkMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0.04, 0.02, -0.68);
    g.add(body, pump, barrel);
  } else if (weaponId === "sniper") {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.72), darkMat);
    body.position.set(0.04, -0.03, -0.38);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.038, 0.32, 12), accentMat);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0.04, 0.08, -0.32);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.65, 8), darkMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0.04, 0.0, -0.95);
    g.add(body, scope, barrel);
  } else if (weaponId === "pistol" || weaponId === "revolver") {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.095, weaponId === "revolver" ? 0.38 : 0.3), darkMat);
    slide.position.set(0.04, 0.01, -0.32);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.09), accentMat);
    grip.position.set(0.04, -0.1, -0.2);
    grip.rotation.x = 0.2;
    g.add(slide, grip);
  } else if (weaponId === "smg") {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.13, 0.42), darkMat);
    body.position.set(0.04, -0.02, -0.3);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.22, 0.07), accentMat);
    mag.position.set(0.04, -0.14, -0.35);
    g.add(body, mag);
  } else {
    // Rocket Launcher
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.92, 12), darkMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0.08, 0.02, -0.38);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.12, 12), accentMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0.08, 0.02, -0.78);
    g.add(tube, ring);
  }
  return g;
}

function initThree() {
  if (renderer) {
    scene.clear();
    doorMeshes.clear();
    others.clear();
    effects = [];
  } else {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(76, window.innerWidth / window.innerHeight, 0.1, 240);
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    document.body.appendChild(renderer.domElement);
    clock = new THREE.Clock();
  }

  activeMap = MAPS[currentMapId] || MAPS.industrial;
  scene.background = new THREE.Color(activeMap.fogColor);
  scene.fog = new THREE.Fog(activeMap.fogColor, activeMap.fogNear, activeMap.fogFar);

  // Skybox gradient dome
  const skyCanvas = document.createElement("canvas");
  skyCanvas.width = 4; skyCanvas.height = 128;
  const sctx = skyCanvas.getContext("2d");
  const grad = sctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, "#" + activeMap.skyTop.toString(16).padStart(6, "0"));
  grad.addColorStop(1, "#" + activeMap.skyBottom.toString(16).padStart(6, "0"));
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 4, 128);
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(160, 20, 12),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
  );
  scene.add(sky);

  // Lights
  scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x334155, activeMap.ambientIntensity));
  const sun = new THREE.DirectionalLight(activeMap.sunColor, activeMap.sunIntensity);
  sun.position.set(...activeMap.sunPos);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 110;
  const sBound = 36;
  sun.shadow.camera.left = -sBound; sun.shadow.camera.right = sBound;
  sun.shadow.camera.top = sBound; sun.shadow.camera.bottom = -sBound;
  scene.add(sun);

  // Ground
  const groundTex = makeProceduralTexture(activeMap.groundColor, activeMap.gridColor, "ground");
  groundTex.repeat.set(10, 10);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(activeMap.halfSize * 2.2, activeMap.halfSize * 2.2),
    new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.9 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Arena boxes
  for (const b of activeMap.boxes) {
    const tex = makeProceduralTexture(b.color, 0xffffff, b.kind);
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(b.sx, b.sy, b.sz),
      new THREE.MeshStandardMaterial({ map: tex, roughness: b.kind === "container" ? 0.55 : 0.78, metalness: b.kind === "container" ? 0.25 : 0.08 })
    );
    mesh.position.set(b.x, b.y, b.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  // Interactive doors
  doorMeshes.clear();
  for (const d of activeMap.doors) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(d.sx, d.sy, d.sz),
      new THREE.MeshStandardMaterial({
        color: d.color,
        roughness: 0.35,
        metalness: 0.5,
        emissive: d.color,
        emissiveIntensity: 0.15
      })
    );
    mesh.position.set(d.x, d.y, d.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    doorMeshes.set(d.id, { mesh, data: d, openAmt: 0 });
  }

  // First-person viewmodel group attached to camera
  scene.add(camera);
  if (viewGroup) camera.remove(viewGroup);
  viewGroup = new THREE.Group();
  viewGroup.position.set(0.24, -0.22, -0.35);
  camera.add(viewGroup);

  weaponModels = {};
  for (const id of WEAPON_ORDER) {
    const wm = createViewModel(id);
    wm.visible = id === currentWeapon;
    viewGroup.add(wm);
    weaponModels[id] = wm;
  }

  muzzleFlashMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfff3b0 })
  );
  muzzleFlashMesh.position.set(0.04, 0.02, -0.92);
  muzzleFlashMesh.visible = false;
  viewGroup.add(muzzleFlashMesh);

  muzzleLight = new THREE.PointLight(0xffdd88, 0, 8);
  muzzleLight.position.set(0.04, 0.02, -0.9);
  viewGroup.add(muzzleLight);
}

function makeNameTag(text, team) {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 64;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "rgba(15,23,42,0.72)";
  ctx.fillRect(16, 10, 224, 40);
  ctx.font = "bold 24px Arial";
  ctx.textAlign = "center";
  ctx.fillStyle = team === 1 ? "#fb7185" : "#38bdf8";
  ctx.fillText(text, 128, 39);
  const tex = new THREE.CanvasTexture(c);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  sprite.scale.set(2.0, 0.5, 1);
  sprite.position.y = 2.35;
  return sprite;
}

function makeAvatar(p) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: p.color || 0x38bdf8, roughness: 0.55 });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.95, 0.42), bodyMat);
  torso.position.y = 1.05;
  torso.castShadow = true;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), new THREE.MeshStandardMaterial({ color: 0xf1c27d }));
  head.position.y = 1.76;
  head.castShadow = true;
  const gun = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.65), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
  gun.position.set(0.42, 1.15, 0.35);
  const tag = makeNameTag(p.name, p.team);
  g.add(torso, head, gun, tag);
  scene.add(g);
  return { mesh: g, targetPos: new THREE.Vector3(p.x, p.y, p.z), targetYaw: p.yaw, name: p.name };
}

function updateDoorVisuals(dt) {
  for (const [id, obj] of doorMeshes) {
    const isOpen = !!doorStates[id]?.open;
    const goal = isOpen ? 1 : 0;
    obj.openAmt += (goal - obj.openAmt) * Math.min(1, dt * 8);
    obj.mesh.position.y = obj.data.y + obj.openAmt * (obj.data.sy + 0.2);
  }
}

function collidesHorizontal(nx, nz, py) {
  const r = PLAYER_RADIUS;
  const limit = activeMap.halfSize - r;
  if (nx < -limit || nx > limit || nz < -limit || nz > limit) return true;

  const checkBox = (b) => {
    const top = b.y + b.sy / 2;
    const bot = b.y - b.sy / 2;
    if (py + 0.95 >= top) return false; // Allow stepping onto low steps/platforms
    if (py + 1.6 < bot) return false;
    return (
      nx + r > b.x - b.sx / 2 &&
      nx - r < b.x + b.sx / 2 &&
      nz + r > b.z - b.sz / 2 &&
      nz - r < b.z + b.sz / 2
    );
  };

  for (const b of activeMap.boxes) {
    if (checkBox(b)) return true;
  }
  for (const d of activeMap.doors) {
    if (doorStates[d.id]?.open) continue;
    if (checkBox(d)) return true;
  }
  return false;
}

function getFloorHeight(x, z, curY) {
  let floorY = 0;
  for (const b of activeMap.boxes) {
    const top = b.y + b.sy / 2;
    if (
      x + PLAYER_RADIUS * 0.6 > b.x - b.sx / 2 &&
      x - PLAYER_RADIUS * 0.6 < b.x + b.sx / 2 &&
      z + PLAYER_RADIUS * 0.6 > b.z - b.sz / 2 &&
      z - PLAYER_RADIUS * 0.6 < b.z + b.sz / 2
    ) {
      if (top <= curY + 1.05 && top > floorY) {
        floorY = top;
      }
    }
  }
  return floorY;
}

function switchWeapon(wId) {
  if (!WEAPONS[wId] || wId === currentWeapon) return;
  currentWeapon = wId;
  reloading = false;
  for (const id of WEAPON_ORDER) {
    if (weaponModels[id]) weaponModels[id].visible = id === wId;
  }
  document.querySelectorAll(".w-btn").forEach((b) => b.classList.toggle("selected", b.dataset.weapon === wId));
  socket.emit("switchWeapon", { weapon: wId });
  updateAmmoHUD();
}

function startReload() {
  const w = WEAPONS[currentWeapon];
  const slot = ammo[currentWeapon];
  if (!slot || reloading || slot.mag >= w.magSize || slot.reserve <= 0) return;
  reloading = true;
  reloadEnd = performance.now() + w.reloadTime;
  window.soundEngine.reload();
  socket.emit("reload", { weapon: currentWeapon });
  updateAmmoHUD();
}

function fireOnce() {
  if (paused || !camera || reloading) return;
  const w = WEAPONS[currentWeapon];
  const now = performance.now();
  if (now - lastShotClient < w.fireRate) return;
  const slot = ammo[currentWeapon];
  if (!slot || slot.mag <= 0) {
    startReload();
    return;
  }
  lastShotClient = now;
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  socket.emit("fire", { direction: { x: dir.x, y: dir.y, z: dir.z }, weapon: currentWeapon });

  // Local instant feedback
  slot.mag = Math.max(0, slot.mag - 1);
  recoilOffset = Math.min(0.14, recoilOffset + w.recoil);
  pitch = Math.min(1.42, pitch + w.recoil * 0.45);
  window.soundEngine.shoot(currentWeapon);
  if (muzzleFlashMesh && muzzleLight) {
    muzzleFlashMesh.visible = true;
    muzzleLight.intensity = 4;
    setTimeout(() => {
      if (muzzleFlashMesh) muzzleFlashMesh.visible = false;
      if (muzzleLight) muzzleLight.intensity = 0;
    }, 55);
  }
  updateAmmoHUD();
}

function spawnTracer(origin, target, color) {
  const start = new THREE.Vector3(
    origin.x,
    origin.y,
    origin.z
  );

  const end = new THREE.Vector3(
    target.x,
    target.y,
    target.z
  );

  const direction = end.clone().sub(start);
  const distance = direction.length();

  if (distance < 0.01) return;

  const projectile = new THREE.Group();

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.105, 12, 10),
    new THREE.MeshBasicMaterial({
      color: color || 0x38bdf8
    })
  );

  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(0.21, 12, 10),
    new THREE.MeshBasicMaterial({
      color: color || 0x38bdf8,
      transparent: true,
      opacity: 0.28,
      depthWrite: false
    })
  );

  projectile.add(core, glow);
  projectile.position.copy(start);

  scene.add(projectile);

  const travelTime = Math.max(0.08, distance / 48);

  effects.push({
    mesh: projectile,
    start,
    end,
    life: travelTime,
    maxLife: travelTime,
    type: "projectile"
  });
}

function spawnExplosion(x, y, z, radius) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.6, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 })
  );
  mesh.position.set(x, y, z);
  scene.add(mesh);
  effects.push({ mesh, life: 0.38, maxLife: 0.38, type: "boom", radius });
  window.soundEngine.explosion();
}

function addFeedItem(text) {
  const el = document.createElement("div");
  el.className = "feed-item";
  el.textContent = text;
  $("feed").prepend(el);
  setTimeout(() => el.remove(), 4200);
}

function updateHUDFromState(state) {
  doorStates = state.doors || {};
  const mins = Math.floor(state.timeLeft / 60);
  const secs = String(state.timeLeft % 60).padStart(2, "0");
  $("timerLabel").textContent = `${String(mins).padStart(2, "0")}:${secs}`;
  $("blueScore").textContent = state.teamScores?.[0] ?? 0;
  $("redScore").textContent = state.teamScores?.[1] ?? 0;

  if (state.phase === "countdown") {
    $("countdownBanner").classList.remove("hidden");
    $("countdownBanner").textContent = Math.max(1, state.countdown);
    $("endOverlay").classList.add("hidden");
  } else if (state.phase === "playing") {
    $("countdownBanner").classList.add("hidden");
    $("endOverlay").classList.add("hidden");
    if (prevPhase === "countdown") window.soundEngine.matchStart();
  } else if (state.phase === "ended") {
    $("winnerText").textContent = state.winnerText || "ROUND OVER";
    $("restartSub").textContent = `Restarting in ${Math.max(1, state.countdown)}s...`;
    $("endOverlay").classList.remove("hidden");
    if (prevPhase === "playing") window.soundEngine.matchEnd();
  }
  prevPhase = state.phase;

  // Players sync
  const ids = new Set(state.players.map((p) => p.id));
  for (const [id, o] of others) {
    if (!ids.has(id)) {
      scene.remove(o.mesh);
      others.delete(id);
    }
  }
  for (const p of state.players) {
    if (p.id === myId) {
      $("hp").textContent = p.hp;
      $("hpbar").style.width = `${p.hp}%`;
      $("hpbar").style.background = p.hp > 50 ? "#10b981" : p.hp > 25 ? "#f59e0b" : "#f43f5e";
      if (!locked && Math.hypot(pos.x - p.x, pos.z - p.z) > 6) {
        pos.set(p.x, p.y, p.z);
      }
      continue;
    }
    let o = others.get(p.id);
    if (!o) {
      o = makeAvatar(p);
      others.set(p.id, o);
    }
    o.targetPos.set(p.x, p.y, p.z);
    o.targetYaw = p.yaw;
    o.mesh.visible = p.alive;
  }

  // Scoreboard
  const sorted = [...state.players].sort((a, b) => b.kills - a.kills);
  $("sbSub").textContent = `ROOM ${state.code}`;
  $("sbBody").innerHTML = sorted
    .map(
      (p) => `<tr>
        <td>${escapeHTML(p.name)}</td>
        <td>${p.team === 1 ? "RED" : "BLUE"}</td>
        <td>${p.kills}</td>
        <td>${p.deaths}</td>
        <td><b>${p.score}</b></td>
      </tr>`
    )
    .join("");
}

function escapeHTML(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

function startGameSession(res) {
  roomCode = res.code;
  currentMode = res.mode;
  currentMapId = res.mapId;
  myId = res.playerId;
  ammo = res.ammo || {};
  $("roomLabel").textContent = roomCode;
  $("mapLabel").textContent = (MAPS[currentMapId]?.name || currentMapId).toUpperCase();
  $("modeLabel").textContent = (MODES[currentMode]?.name || currentMode).toUpperCase();
  $("menu").classList.add("hidden");
  $("hud").classList.remove("hidden");
  if (isMobile) $("mobile").classList.remove("hidden");
  window.soundEngine.toggleMenuMusic(false);
  buildWeaponBar();
  initThree();
  updateAmmoHUD();
  animate();
}

// MENU TABS
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-body").forEach((t) => t.classList.add("hidden"));
    btn.classList.add("active");
    $(btn.dataset.tab).classList.remove("hidden");
  };
});

$("volumeSlider").oninput = (e) => {
  const v = e.target.value;
  $("volVal").textContent = `${v}%`;
  window.soundEngine.setVolume(v / 100);
};
$("sensSlider").oninput = (e) => {
  sensitivity = Number(e.target.value);
  $("sensVal").textContent = `${sensitivity.toFixed(1)}x`;
};
$("musicToggle").onchange = (e) => window.soundEngine.toggleMenuMusic(e.target.checked);

$("create").onclick = () => {
  $("error").textContent = "";
  socket.emit("createRoom", { name: $("name").value, mode: $("mode").value, mapId: $("mapId").value }, (res) => {
    if (res.ok) startGameSession(res);
    else $("error").textContent = res.error || "Could not create room.";
  });
};

$("quickPractice").onclick = () => {
  $("error").textContent = "";
  socket.emit("createRoom", { name: $("name").value, mode: "practice", mapId: $("mapId").value }, (res) => {
    if (res.ok) startGameSession(res);
    else $("error").textContent = res.error || "Could not start practice.";
  });
};

$("join").onclick = () => {
  $("error").textContent = "";
  socket.emit("joinRoom", { name: $("name").value, code: $("room").value }, (res) => {
    if (res.ok) startGameSession(res);
    else $("error").textContent = res.error || "Could not join room.";
  });
};

const leaveAction = () => {
  socket.emit("leaveRoom");
  location.reload();
};
$("leave").onclick = leaveAction;
$("pauseLeaveBtn").onclick = leaveAction;
$("pauseBtn").onclick = () => togglePause(true);
$("resumeBtn").onclick = () => togglePause(false);

function togglePause(state) {
  paused = state;
  $("pauseMenu").classList.toggle("hidden", !state);
  if (state && document.pointerLockElement) document.exitPointerLock?.();
}

// SOCKET EVENTS
socket.on("state", (state) => {
  if (state.code === roomCode) updateHUDFromState(state);
});
socket.on("ammoSync", ({ weapon, mag, reserve }) => {
  ammo[weapon] = { mag, reserve };
  if (weapon === currentWeapon) {
    reloading = false;
    updateAmmoHUD();
  }
});
socket.on("shotFx", (fx) => {
  spawnTracer(fx.origin, fx.target, fx.color);
});
socket.on("explosion", (ex) => spawnExplosion(ex.x, ex.y, ex.z, ex.radius));
socket.on("doorUpdate", ({ doorId, open }) => {
  doorStates[doorId] = { open };
  window.soundEngine.door();
});
socket.on("impact", (d) => {
  if (d.from === myId) {
    window.soundEngine.hit(d.headshot);
    $("hitmarker").classList.remove("hidden");
    setTimeout(() => $("hitmarker").classList.add("hidden"), 90);
  }
  if (d.to === myId) {
    $("damageFlash").classList.remove("hidden");
    setTimeout(() => $("damageFlash").classList.add("hidden"), 130);
  }
});
socket.on("kill", (d) => {
  if (d.killerId === myId) window.soundEngine.kill();
});
socket.on("feed", (d) => addFeedItem(d.text));

// INPUT
function requestLock() {
  if (!isMobile && renderer && !paused && document.pointerLockElement !== renderer.domElement) {
    renderer.domElement.requestPointerLock?.();
  }
}
document.addEventListener("pointerlockchange", () => {
  locked = document.pointerLockElement === renderer?.domElement;
  $("notice").classList.toggle("hidden", locked || isMobile);
});
document.addEventListener("mousedown", (e) => {
  if ($("hud").classList.contains("hidden") || paused) return;
  if (e.target.tagName === "BUTTON") return;
  if (!isMobile && !locked) {
    requestLock();
    return;
  }
  mouseDown = true;
  fireOnce();
});
document.addEventListener("mouseup", () => { mouseDown = false; });
document.addEventListener("mousemove", (e) => {
  if (!locked || paused) return;
  yaw -= e.movementX * 0.0022 * sensitivity;
  pitch -= e.movementY * 0.0022 * sensitivity;
  pitch = Math.max(-1.42, Math.min(1.42, pitch));
});
document.addEventListener("keydown", (e) => {
  keyState[e.code] = true;
  if ($("hud").classList.contains("hidden")) return;
  if (e.code === "Tab") { e.preventDefault(); $("scoreboard").classList.remove("hidden"); }
  if (e.code === "KeyR") startReload();
  if (e.code === "KeyE" && nearestDoorId) socket.emit("toggleDoor", { doorId: nearestDoorId });
  if (e.code === "Escape") togglePause(!paused);
  if (e.code.startsWith("Digit")) {
    const idx = Number(e.code.replace("Digit", "")) - 1;
    if (WEAPON_ORDER[idx]) switchWeapon(WEAPON_ORDER[idx]);
  }
});
document.addEventListener("keyup", (e) => {
  keyState[e.code] = false;
  if (e.code === "Tab") $("scoreboard").classList.add("hidden");
});

// MOBILE TOUCH CONTROLS
let stickId = null, aimId = null, aimLastX = 0, aimLastY = 0;
const stickEl = $("stick");
const knobEl = $("stickKnob");
if (stickEl) {
  stickEl.addEventListener("touchstart", (e) => {
    const t = e.changedTouches[0];
    stickId = t.identifier;
    e.preventDefault();
  }, { passive: false });
  stickEl.addEventListener("touchmove", (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier !== stickId) continue;
      const rect = stickEl.getBoundingClientRect();
      const dx = t.clientX - (rect.left + rect.width / 2);
      const dy = t.clientY - (rect.top + rect.height / 2);
      const maxR = 38;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, maxR);
      const ang = Math.atan2(dy, dx);
      knobEl.style.left = `${32 + Math.cos(ang) * clamped}px`;
      knobEl.style.top = `${32 + Math.sin(ang) * clamped}px`;
      joyVec.x = (Math.cos(ang) * clamped) / maxR;
      joyVec.y = (Math.sin(ang) * clamped) / maxR;
    }
    e.preventDefault();
  }, { passive: false });
  const resetStick = () => {
    stickId = null;
    joyVec.x = 0; joyVec.y = 0;
    knobEl.style.left = "32px";
    knobEl.style.top = "32px";
  };
  stickEl.addEventListener("touchend", resetStick);
  stickEl.addEventListener("touchcancel", resetStick);
}

document.addEventListener("touchstart", (e) => {
  if ($("hud").classList.contains("hidden") || e.target.closest("#stick") || e.target.closest("button")) return;
  const t = e.changedTouches[0];
  aimId = t.identifier;
  aimLastX = t.clientX;
  aimLastY = t.clientY;
});
document.addEventListener("touchmove", (e) => {
  if (aimId === null) return;
  for (const t of e.changedTouches) {
    if (t.identifier !== aimId) continue;
    yaw -= (t.clientX - aimLastX) * 0.0055 * sensitivity;
    pitch -= (t.clientY - aimLastY) * 0.0045 * sensitivity;
    pitch = Math.max(-1.4, Math.min(1.4, pitch));
    aimLastX = t.clientX;
    aimLastY = t.clientY;
  }
});
document.addEventListener("touchend", (e) => {
  for (const t of e.changedTouches) if (t.identifier === aimId) aimId = null;
});

$("mobShoot").addEventListener("touchstart", (e) => { e.preventDefault(); mouseDown = true; fireOnce(); }, { passive: false });
$("mobShoot").addEventListener("touchend", () => { mouseDown = false; });
$("mobJump").addEventListener("touchstart", (e) => {
  e.preventDefault();

  if (jumpsUsed < 2 && !paused) {
    velY = jumpsUsed === 0 ? 8.4 : 7.8;
    onGround = false;
    jumpsUsed++;

    window.soundEngine.jump();
  }
}, { passive: false });
$("mobReload").addEventListener("touchstart", (e) => { e.preventDefault(); startReload(); }, { passive: false });
$("mobSprint").addEventListener("touchstart", (e) => { e.preventDefault(); mobileSprint = !mobileSprint; }, { passive: false });
$("mobSwitch").addEventListener("touchstart", (e) => {
  e.preventDefault();
  const next = WEAPON_ORDER[(WEAPON_ORDER.indexOf(currentWeapon) + 1) % WEAPON_ORDER.length];
  switchWeapon(next);
}, { passive: false });

window.addEventListener("resize", () => {
  if (!camera || !renderer) return;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function animate() {
  if ($("hud").classList.contains("hidden") || !renderer) return;
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (reloading && performance.now() >= reloadEnd) {
    reloading = false;
    updateAmmoHUD();
  }

  if (!paused && (locked || isMobile)) {
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const move = new THREE.Vector3();
    if (keyState.KeyW) move.add(forward);
    if (keyState.KeyS) move.sub(forward);
    if (keyState.KeyD) move.add(right);
    if (keyState.KeyA) move.sub(right);
    if (Math.hypot(joyVec.x, joyVec.y) > 0.1) {
      move.addScaledVector(right, joyVec.x);
      move.addScaledVector(forward, -joyVec.y);
    }

    // ADVANCED MOVEMENT
const slideKey =
  keyState.ControlLeft ||
  keyState.ControlRight;

const crouchKey = keyState.KeyC;

const moving = move.lengthSq() > 0.1;

// Start slide when moving on the ground.
if (
  slideKey &&
  moving &&
  onGround &&
  !sliding
) {
  sliding = true;
  slideTime = 0.75;

  slideDir.copy(move).normalize();
}

// Slide timer.
if (sliding) {
  slideTime -= dt;

  if (slideTime <= 0 || !onGround) {
    sliding = false;
    slideTime = 0;
  }
}

crouching = !!(slideKey || crouchKey || sliding);

const sprinting =
  !crouching &&
  (keyState.ShiftLeft || mobileSprint);

let speed = crouching ? 4.2 : sprinting ? 10.6 : 7.0;

// Sliding gives a speed boost.
if (sliding) {
  speed = 12.5;
  move.copy(slideDir);
} else if (moving) {
  move.normalize();
}

if (move.lengthSq() > 0) {
  move.multiplyScalar(speed * dt);

  if (!collidesHorizontal(pos.x + move.x, pos.z, pos.y)) {
    pos.x += move.x;
  }

  if (!collidesHorizontal(pos.x, pos.z + move.z, pos.y)) {
    pos.z += move.z;
  }

  bobPhase += dt * (sprinting ? 14 : sliding ? 17 : 9);

  stepTimer -= dt;

  if (onGround && !sliding && stepTimer <= 0) {
    window.soundEngine.footstep();
    stepTimer = sprinting ? 0.28 : 0.42;
  }
}

    if (pos.y <= floorY) {
  pos.y = floorY;
  velY = 0;
  onGround = true;
}
    velY -= 21 * dt;
    pos.y += velY * dt;
    const floorY = getFloorHeight(pos.x, pos.z, pos.y);
    if (pos.y <= floorY) {
      pos.y = floorY;
      velY = 0;
      onGround = true;
    }

    // Check auto fire
    if (mouseDown && WEAPONS[currentWeapon].auto) fireOnce();

    // Nearest door check
    nearestDoorId = null;
    for (const d of activeMap.doors) {
      if (Math.hypot(pos.x - d.x, pos.z - d.z) < 4.5) {
        nearestDoorId = d.id;
        break;
      }
    }
    $("doorHint").classList.toggle("hidden", !nearestDoorId);

    if (performance.now() - lastMoveSent > 45) {
      socket.emit("move", { x: pos.x, y: pos.y, z: pos.z, yaw, pitch, crouching, weapon: currentWeapon });
      lastMoveSent = performance.now();
    }
  }

  // Camera & viewmodel animation
  const eyeH = crouching ? 1.05 : 1.55;
  camera.position.set(pos.x, pos.y + eyeH, pos.z);
  camera.rotation.order = "YXZ";
  camera.rotation.y = yaw;
  camera.rotation.x = pitch;

  if (viewGroup) {
    recoilOffset *= Math.max(0, 1 - dt * 14);
    const bobX = Math.cos(bobPhase) * 0.012;
    const bobY = Math.abs(Math.sin(bobPhase)) * 0.015;
    const reloadDip = reloading ? -0.14 : 0;
    viewGroup.position.set(0.24 + bobX, -0.22 - bobY + reloadDip, -0.35 + recoilOffset);
    viewGroup.rotation.x = recoilOffset * 1.8;
  }

  // Smooth interpolation for remote players
  for (const o of others.values()) {
    o.mesh.position.lerp(o.targetPos, Math.min(1, dt * 14));
    o.mesh.rotation.y = o.targetYaw;
  }

  updateDoorVisuals(dt);

  // EFFECTS AND MOVING PROJECTILES
for (let i = effects.length - 1; i >= 0; i--) {
  const e = effects[i];

  e.life -= dt;

  if (e.type === "boom") {
    const s = 1 + (1 - e.life / e.maxLife) * e.radius;
    e.mesh.scale.set(s, s, s);
    e.mesh.material.opacity = Math.max(
      0,
      e.life / e.maxLife
    );
  }

  if (e.type === "projectile") {
    const progress = THREE.MathUtils.clamp(
      1 - e.life / e.maxLife,
      0,
      1
    );

    e.mesh.position.lerpVectors(
      e.start,
      e.end,
      progress
    );

    const pulse = 1 + Math.sin(performance.now() * 0.025) * 0.12;
    e.mesh.scale.setScalar(pulse);
  }

  if (e.life <= 0) {
    scene.remove(e.mesh);

    e.mesh.traverse(obj => {
      if (obj.geometry) obj.geometry.dispose();

      if (obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach(m => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });

    effects.splice(i, 1);
  }
}

  renderer.render(scene, camera);
}
