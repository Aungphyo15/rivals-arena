const express = require("express");
const http = require("http");
const path = require("path");
const { Server } = require("socket.io");
const crypto = require("crypto");
const GAME_DATA = require("./shared/gameData");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST"] }
});

const PORT = process.env.PORT || 3000;
app.use(express.static(path.join(__dirname, "public")));
app.use("/shared", express.static(path.join(__dirname, "shared")));

const { WEAPON_ORDER, WEAPONS, MODES, MAPS, PLAYER_RADIUS, PLAYER_HEIGHT } = GAME_DATA;
const rooms = new Map();
const TEAM_COLORS = [0x38bdf8, 0xf43f5e];
const PLAYER_COLORS = [0x38bdf8, 0xf59e0b, 0x10b981, 0xa855f7, 0xf43f5e, 0x06b6d4, 0xec4899, 0x84cc16];

function cleanName(v) {
  return String(v || "Player").replace(/[<>]/g, "").trim().slice(0, 16) || "Player";
}

function generateRoomCode() {
  let code = "";
  do {
    code = crypto.randomBytes(3).toString("hex").toUpperCase();
  } while (rooms.has(code));
  return code;
}

function freshAmmo() {
  const ammo = {};
  for (const id of WEAPON_ORDER) {
    ammo[id] = { mag: WEAPONS[id].magSize, reserve: WEAPONS[id].reserveMax };
  }
  return ammo;
}

function createDoorStates(mapId) {
  const map = MAPS[mapId] || MAPS.industrial;
  const doors = {};
  for (const d of map.doors) {
    doors[d.id] = { open: false };
  }
  return doors;
}

function pickSpawn(room, player) {
  const map = MAPS[room.mapId] || MAPS.industrial;
  const modeCfg = MODES[room.mode] || MODES.ffa;
  let candidates = map.spawns;
  if (modeCfg.teamMode) {
    const teamSpawns = map.spawns.filter((s) => s.team === player.team);
    if (teamSpawns.length) candidates = teamSpawns;
  }
  let best = candidates[Math.floor(Math.random() * candidates.length)];
  let bestDist = -1;
  for (const sp of candidates) {
    let minD = Infinity;
    for (const other of room.players.values()) {
      if (other.id === player.id || !other.alive) continue;
      const d = Math.hypot(other.x - sp.x, other.z - sp.z);
      if (d < minD) minD = d;
    }
    if (minD > bestDist) {
      bestDist = minD;
      best = sp;
    }
  }
  return { x: best.x, y: best.y || 0, z: best.z };
}

function assignTeam(room, excludeId) {
  const modeCfg = MODES[room.mode] || MODES.ffa;
  if (!modeCfg.teamMode) return 0;
  const counts = [0, 0];
  for (const p of room.players.values()) {
    if (p.id === excludeId || p.isBot) continue;
    counts[p.team === 1 ? 1 : 0]++;
  }
  return counts[0] <= counts[1] ? 0 : 1;
}

function spawnPlayer(room, player) {
  const sp = pickSpawn(room, player);
  player.x = sp.x;
  player.y = sp.y;
  player.z = sp.z;
  player.yaw = Math.atan2(0 - sp.x, 0 - sp.z);
  player.pitch = 0;
  player.hp = 100;
  player.alive = true;
  player.crouching = false;
  player.reloading = false;
  player.reloadUntil = 0;
  player.ammo = freshAmmo();
}

function createPlayer(id, name, room, isBot = false) {
  const team = assignTeam(room, id);
  const modeCfg = MODES[room.mode] || MODES.ffa;
  const color = modeCfg.teamMode
    ? TEAM_COLORS[team]
    : PLAYER_COLORS[room.players.size % PLAYER_COLORS.length];
  const p = {
    id,
    name,
    isBot,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    hp: 100,
    score: 0,
    deaths: 0,
    kills: 0,
    alive: true,
    team,
    color,
    weapon: "pulse",
    crouching: false,
    lastShot: 0,
    reloading: false,
    reloadUntil: 0,
    ammo: freshAmmo(),
    botDir: Math.random() * Math.PI * 2,
    botTimer: 0
  };
  spawnPlayer(room, p);
  return p;
}

function setupPracticeBots(room) {
  if (room.mode !== "practice") return;
  const names = ["ALPHA-BOT", "NOVA-BOT", "APEX-BOT"];
  for (let i = 0; i < names.length; i++) {
    const id = `bot_${i + 1}`;
    const bot = createPlayer(id, names[i], room, true);
    bot.team = 1;
    bot.color = 0xf43f5e;
    room.players.set(id, bot);
  }
}

function getRoomBySocket(socket) {
  for (const room of rooms.values()) {
    if (room.players.has(socket.id)) return room;
  }
  return null;
}

function publicPlayer(p) {
  return {
    id: p.id,
    name: p.name,
    isBot: !!p.isBot,
    x: Number(p.x.toFixed(2)),
    y: Number(p.y.toFixed(2)),
    z: Number(p.z.toFixed(2)),
    yaw: Number(p.yaw.toFixed(3)),
    pitch: Number(p.pitch.toFixed(3)),
    hp: Math.max(0, Math.round(p.hp)),
    score: p.score,
    kills: p.kills,
    deaths: p.deaths,
    alive: p.alive,
    team: p.team,
    color: p.color,
    weapon: p.weapon,
    crouching: p.crouching,
    reloading: p.reloading
  };
}

function publicRoom(room) {
  const players = [];
  const teamScores = [0, 0];
  for (const p of room.players.values()) {
    players.push(publicPlayer(p));
    if (!p.isBot) teamScores[p.team === 1 ? 1 : 0] += p.kills;
  }
  return {
    code: room.code,
    mode: room.mode,
    mapId: room.mapId,
    phase: room.phase,
    timeLeft: Math.max(0, Math.ceil(room.timeLeft)),
    countdown: Math.max(0, Math.ceil(room.countdown)),
    scoreLimit: (MODES[room.mode] || MODES.ffa).scoreLimit,
    teamScores,
    winnerText: room.winnerText || "",
    doors: room.doors,
    players
  };
}

function broadcastRoom(room) {
  io.to(room.code).emit("state", publicRoom(room));
}

function leaveRoom(socket) {
  const room = getRoomBySocket(socket);
  if (!room) return;
  const p = room.players.get(socket.id);
  if (p) {
    io.to(room.code).emit("feed", { text: `${p.name} left the match`, type: "system" });
  }
  room.players.delete(socket.id);
  socket.leave(room.code);
  const humanCount = [...room.players.values()].filter((q) => !q.isBot).length;
  if (humanCount === 0) {
    rooms.delete(room.code);
  } else {
    broadcastRoom(room);
  }
}

function isBoxBlockingSegment(x0, y0, z0, x1, y1, z1, box) {
  const minX = box.x - box.sx / 2;
  const maxX = box.x + box.sx / 2;
  const minY = box.y - box.sy / 2;
  const maxY = box.y + box.sy / 2;
  const minZ = box.z - box.sz / 2;
  const maxZ = box.z + box.sz / 2;

  const steps = Math.max(4, Math.ceil(Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 0.8));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    const z = z0 + (z1 - z0) * t;
    if (x >= minX && x <= maxX && y >= minY && y <= maxY && z >= minZ && z <= maxZ) {
      return { hit: true, x, y, z, t };
    }
  }
  return { hit: false };
}

function findWallImpact(room, x0, y0, z0, dir, maxRange) {
  const map = MAPS[room.mapId] || MAPS.industrial;
  let closest = { hit: false, dist: maxRange, x: x0 + dir.x * maxRange, y: y0 + dir.y * maxRange, z: z0 + dir.z * maxRange };
  const x1 = x0 + dir.x * maxRange;
  const y1 = y0 + dir.y * maxRange;
  const z1 = z0 + dir.z * maxRange;

  for (const b of map.boxes) {
    const res = isBoxBlockingSegment(x0, y0, z0, x1, y1, z1, b);
    if (res.hit) {
      const d = res.t * maxRange;
      if (d < closest.dist) {
        closest = { hit: true, dist: d, x: res.x, y: res.y, z: res.z };
      }
    }
  }
  for (const d of map.doors) {
    if (room.doors[d.id]?.open) continue;
    const res = isBoxBlockingSegment(x0, y0, z0, x1, y1, z1, d);
    if (res.hit) {
      const dist = res.t * maxRange;
      if (dist < closest.dist) {
        closest = { hit: true, dist, x: res.x, y: res.y, z: res.z };
      }
    }
  }
  return closest;
}

function applyDamage(room, attacker, victim, dmg, weaponId, isHeadshot) {
  if (!victim.alive || victim.id === attacker.id) return;
  const modeCfg = MODES[room.mode] || MODES.ffa;
  if (
  room.mode !== "practice" &&
  modeCfg.teamMode &&
  attacker.team === victim.team &&
  !victim.isBot
) return;

  victim.hp = Math.max(0, victim.hp - dmg);
  io.to(room.code).emit("impact", {
    from: attacker.id,
    to: victim.id,
    weapon: weaponId,
    damage: Math.round(dmg),
    headshot: !!isHeadshot,
    x: victim.x,
    y: victim.y + 1.2,
    z: victim.z
  });

  if (victim.hp <= 0) {
    victim.alive = false;
    victim.deaths++;
    attacker.kills++;
    attacker.score += 1;

    const wName = (WEAPONS[weaponId] || WEAPONS.pulse).name;
    const hsTag = isHeadshot ? " (HEADSHOT)" : "";
    io.to(room.code).emit("feed", {
      text: `${attacker.name} eliminated ${victim.name} with ${wName}${hsTag}`,
      killer: attacker.name,
      victim: victim.name,
      weapon: wName,
      headshot: !!isHeadshot
    });
    io.to(room.code).emit("kill", { killerId: attacker.id, victimId: victim.id, weapon: weaponId });

    checkWinCondition(room);

    setTimeout(() => {
      const rr = rooms.get(room.code);
      if (!rr || rr.phase === "ended") return;
      const vp = rr.players.get(victim.id);
      if (vp) {
        spawnPlayer(rr, vp);
        broadcastRoom(rr);
      }
    }, 2100);
  }
}

function botTryShoot(room, bot) {
  if (room.phase !== "playing" || !bot.alive) return;

  const targets = [...room.players.values()].filter(
    p => !p.isBot && p.alive
  );

  if (!targets.length) return;

  let target = null;
  let nearestDistance = Infinity;

  for (const p of targets) {
    const d = Math.hypot(p.x - bot.x, p.z - bot.z);
    if (d < nearestDistance) {
      nearestDistance = d;
      target = p;
    }
  }

  if (!target || nearestDistance > 48) return;

  const now = Date.now();
  const weaponId = "pulse";
  const weapon = WEAPONS[weaponId];

  if (!weapon || now - bot.lastShot < 550) return;

  bot.lastShot = now;

  // Predict the player's movement slightly.
  const lead = 0.16;
  const destination = {
    x: target.x,
    y: target.y + (target.crouching ? 0.75 : 1.05),
    z: target.z
  };

  const origin = {
    x: bot.x,
    y: bot.y + 1.55,
    z: bot.z
  };

  // Expert aim, with a small amount of variation.
  destination.x += (Math.random() - 0.5) * 0.45;
  destination.z += (Math.random() - 0.5) * 0.45;

  const dx = destination.x - origin.x;
  const dy = destination.y - origin.y;
  const dz = destination.z - origin.z;
  const distance = Math.hypot(dx, dy, dz) || 1;

  const direction = {
    x: dx / distance,
    y: dy / distance,
    z: dz / distance
  };

  bot.yaw = Math.atan2(-dx, -dz);

  const wall = findWallImpact(
    room,
    origin.x,
    origin.y,
    origin.z,
    direction,
    weapon.range
  );

  const blocked = wall.dist < distance - 0.6;

  const finalTarget = blocked
    ? { x: wall.x, y: wall.y, z: wall.z }
    : destination;

  io.to(room.code).emit("shotFx", {
    from: bot.id,
    weapon: weaponId,
    origin,
    target: finalTarget,
    color: weapon.muzzleColor
  });

  if (blocked) return;

  // Expert bots are accurate, but not perfect.
  if (Math.random() > 0.82) return;

  applyDamage(
    room,
    bot,
    target,
    weapon.damage * 0.65,
    weaponId,
    false
  );
}

function checkWinCondition(room) {
  if (room.phase !== "playing") return;
  const modeCfg = MODES[room.mode] || MODES.ffa;
  if (modeCfg.teamMode) {
    const teamScores = [0, 0];
    for (const p of room.players.values()) {
      if (!p.isBot) teamScores[p.team === 1 ? 1 : 0] += p.kills;
    }
    if (teamScores[0] >= modeCfg.scoreLimit) {
      endRound(room, "BLUE TEAM WINS!");
    } else if (teamScores[1] >= modeCfg.scoreLimit) {
      endRound(room, "RED TEAM WINS!");
    }
  } else {
    for (const p of room.players.values()) {
      if (!p.isBot && p.kills >= modeCfg.scoreLimit) {
        endRound(room, `${p.name.toUpperCase()} WINS!`);
        return;
      }
    }
  }
}

function endRound(room, winnerText) {
  room.phase = "ended";
  room.winnerText = winnerText;
  room.countdown = 6;
  io.to(room.code).emit("roundEnd", { winnerText, players: publicRoom(room).players });
  broadcastRoom(room);
}

function restartRound(room) {
  const modeCfg = MODES[room.mode] || MODES.ffa;
  room.phase = "countdown";
  room.countdown = 3;
  room.timeLeft = modeCfg.durationSec;
  room.winnerText = "";
  room.doors = createDoorStates(room.mapId);
  for (const p of room.players.values()) {
    p.score = 0;
    p.kills = 0;
    p.deaths = 0;
    spawnPlayer(room, p);
  }
  broadcastRoom(room);
}

io.on("connection", (socket) => {
  socket.on("createRoom", ({ name, mode, mapId } = {}, cb = () => {}) => {
    leaveRoom(socket);
    const validMode = MODES[mode] ? mode : "ffa";
    const validMap = MAPS[mapId] ? mapId : "industrial";
    const code = generateRoomCode();
    const room = {
      code,
      mode: validMode,
      mapId: validMap,
      phase: "countdown",
      countdown: 3,
      timeLeft: MODES[validMode].durationSec,
      winnerText: "",
      doors: createDoorStates(validMap),
      players: new Map()
    };
    const player = createPlayer(socket.id, cleanName(name), room, false);
    room.players.set(socket.id, player);
    setupPracticeBots(room);
    rooms.set(code, room);
    socket.join(code);
    cb({ ok: true, code, mode: validMode, mapId: validMap, playerId: socket.id, ammo: player.ammo });
    io.to(code).emit("feed", { text: `${player.name} created room ${code}`, type: "system" });
    broadcastRoom(room);
  });

  socket.on("joinRoom", ({ name, code } = {}, cb = () => {}) => {
    leaveRoom(socket);
    const cleanCode = String(code || "").toUpperCase().trim();
    const room = rooms.get(cleanCode);
    if (!room) return cb({ ok: false, error: "Room not found. Check the room code." });
    const modeCfg = MODES[room.mode] || MODES.ffa;
    const humanCount = [...room.players.values()].filter((p) => !p.isBot).length;
    if (humanCount >= modeCfg.maxPlayers) {
      return cb({ ok: false, error: `Room is full (${modeCfg.maxPlayers} players max for ${modeCfg.name}).` });
    }
    const player = createPlayer(socket.id, cleanName(name), room, false);
    room.players.set(socket.id, player);
    socket.join(cleanCode);
    cb({ ok: true, code: cleanCode, mode: room.mode, mapId: room.mapId, playerId: socket.id, ammo: player.ammo });
    io.to(cleanCode).emit("feed", { text: `${player.name} joined the match`, type: "system" });
    broadcastRoom(room);
  });

  socket.on("move", (data = {}) => {
    const room = getRoomBySocket(socket);
    const p = room && room.players.get(socket.id);
    if (!p || !p.alive) return;
    const map = MAPS[room.mapId] || MAPS.industrial;
    const x = Number(data.x);
    const y = Number(data.y);
    const z = Number(data.z);
    const yaw = Number(data.yaw);
    const pitch = Number(data.pitch);
    if (![x, y, z, yaw, pitch].every(Number.isFinite)) return;
    const limit = map.halfSize - 0.6;
    p.x = Math.max(-limit, Math.min(limit, x));
    p.y = Math.max(0, Math.min(12, y));
    p.z = Math.max(-limit, Math.min(limit, z));
    p.yaw = yaw;
    p.pitch = Math.max(-1.45, Math.min(1.45, pitch));
    p.crouching = !!data.crouching;
    if (WEAPONS[data.weapon]) p.weapon = data.weapon;
  });

  socket.on("switchWeapon", ({ weapon } = {}) => {
    const room = getRoomBySocket(socket);
    const p = room && room.players.get(socket.id);
    if (!p || !WEAPONS[weapon]) return;
    p.weapon = weapon;
    p.reloading = false;
    p.reloadUntil = 0;
  });

  socket.on("reload", ({ weapon } = {}) => {
    const room = getRoomBySocket(socket);
    const p = room && room.players.get(socket.id);
    if (!p || !p.alive || p.reloading) return;
    const wId = WEAPONS[weapon] ? weapon : p.weapon;
    const w = WEAPONS[wId];
    const slot = p.ammo[wId];
    if (!slot || slot.mag >= w.magSize || slot.reserve <= 0) return;
    p.reloading = true;
    p.reloadUntil = Date.now() + w.reloadTime;
    setTimeout(() => {
      if (!p.reloading) return;
      const need = w.magSize - slot.mag;
      const take = Math.min(need, slot.reserve);
      slot.mag += take;
      slot.reserve -= take;
      p.reloading = false;
      p.reloadUntil = 0;
      socket.emit("ammoSync", { weapon: wId, mag: slot.mag, reserve: slot.reserve });
    }, w.reloadTime);
  });

  socket.on("toggleDoor", ({ doorId } = {}) => {
    const room = getRoomBySocket(socket);
    if (!room || !room.doors[doorId]) return;
    room.doors[doorId].open = !room.doors[doorId].open;
    io.to(room.code).emit("doorUpdate", { doorId, open: room.doors[doorId].open });
  });

  socket.on("fire", ({ direction, weapon } = {}) => {
    const room = getRoomBySocket(socket);
    const shooter = room && room.players.get(socket.id);
    if (!shooter || !shooter.alive || room.phase === "ended") return;
    const wId = WEAPONS[weapon] ? weapon : shooter.weapon;
    const w = WEAPONS[wId];
    shooter.weapon = wId;

    const now = Date.now();
    if (shooter.reloading) return;
    if (now - shooter.lastShot < w.fireRate * 0.78) return;

    const slot = shooter.ammo[wId];
    if (!slot || slot.mag <= 0) {
      socket.emit("emptyMag", { weapon: wId });
      return;
    }

    shooter.lastShot = now;
    slot.mag = Math.max(0, slot.mag - 1);
    socket.emit("ammoSync", { weapon: wId, mag: slot.mag, reserve: slot.reserve });

    const dx = Number(direction?.x);
    const dy = Number(direction?.y);
    const dz = Number(direction?.z);
    if (![dx, dy, dz].every(Number.isFinite)) return;
    const len = Math.hypot(dx, dy, dz) || 1;
    const baseDir = { x: dx / len, y: dy / len, z: dz / len };
    const eyeY = shooter.y + (shooter.crouching ? 1.0 : 1.55);

    const wallHit = findWallImpact(room, shooter.x, eyeY, shooter.z, baseDir, w.range);

    io.to(room.code).emit("shotFx", {
      from: shooter.id,
      weapon: wId,
      origin: { x: shooter.x, y: eyeY, z: shooter.z },
      target: { x: wallHit.x, y: wallHit.y, z: wallHit.z },
      color: w.muzzleColor
    });

    if (wId === "rocket") {
      io.to(room.code).emit("explosion", { x: wallHit.x, y: wallHit.y, z: wallHit.z, radius: w.splashRadius });
      for (const target of room.players.values()) {
        if (!target.alive) continue;
        const d = Math.hypot(target.x - wallHit.x, target.y + 0.9 - wallHit.y, target.z - wallHit.z);
        if (d <= w.splashRadius) {
          const factor = 1 - (d / w.splashRadius) * 0.65;
          applyDamage(room, shooter, target, w.damage * factor, wId, false);
        }
      }
      broadcastRoom(room);
      return;
    }

    const shots = w.pellets || 1;
    for (let s = 0; s < shots; s++) {
      const sp = w.spread * (shots > 1 ? 1.0 : 0.6);
      const rx = baseDir.x + (Math.random() - 0.5) * sp;
      const ry = baseDir.y + (Math.random() - 0.5) * sp;
      const rz = baseDir.z + (Math.random() - 0.5) * sp;
      const rLen = Math.hypot(rx, ry, rz) || 1;
      const dir = { x: rx / rLen, y: ry / rLen, z: rz / rLen };

      let hitTarget = null;
      let hitDist = wallHit.dist;
      let hitHead = false;

      for (const target of room.players.values()) {
        if (target.id === shooter.id || !target.alive) continue;
        const targetH = target.crouching ? 1.15 : PLAYER_HEIGHT;
        const cx = target.x - shooter.x;
        const cy = (target.y + targetH * 0.55) - eyeY;
        const cz = target.z - shooter.z;
        const along = cx * dir.x + cy * dir.y + cz * dir.z;
        if (along < 0 || along > hitDist) continue;
        const px = shooter.x + dir.x * along;
        const py = eyeY + dir.y * along;
        const pz = shooter.z + dir.z * along;
        const horizMiss = Math.hypot(px - target.x, pz - target.z);
        if (horizMiss <= PLAYER_RADIUS + 0.32 && py >= target.y - 0.1 && py <= target.y + targetH + 0.28) {
          hitDist = along;
          hitTarget = target;
          hitHead = py >= target.y + targetH - 0.42;
        }
      }

      if (hitTarget) {
        const dmg = hitHead ? w.damage * w.headshotMult : w.damage;
        applyDamage(room, shooter, hitTarget, dmg, wId, hitHead);
      }
    }
    broadcastRoom(room);
  });

  socket.on("leaveRoom", () => leaveRoom(socket));
  socket.on("disconnect", () => leaveRoom(socket));
});

// Game loop: timers, countdowns, practice bots
setInterval(() => {
  const dt = 0.1;
  for (const room of rooms.values()) {
    if (room.phase === "countdown") {
      room.countdown -= dt;
      if (room.countdown <= 0) {
        room.phase = "playing";
        room.countdown = 0;
        io.to(room.code).emit("matchStart", { mode: room.mode });
      }
    } else if (room.phase === "playing") {
      room.timeLeft -= dt;
      if (room.timeLeft <= 0) {
        room.timeLeft = 0;
        const sorted = [...room.players.values()].filter((p) => !p.isBot).sort((a, b) => b.kills - a.kills);
        const winner = sorted[0] ? `${sorted[0].name.toUpperCase()} WINS!` : "TIME UP!";
        endRound(room, winner);
      }
    } else if (room.phase === "ended") {
      room.countdown -= dt;
      if (room.countdown <= 0) {
        restartRound(room);
      }
    }

   // EXPERT PRACTICE BOT AI
if (room.mode === "practice") {
  const map = MAPS[room.mapId] || MAPS.industrial;

  for (const bot of room.players.values()) {
    if (!bot.isBot || !bot.alive) continue;

    const targets = [...room.players.values()].filter(
      p => !p.isBot && p.alive
    );

    if (!targets.length) continue;

    // Find nearest human.
    let target = targets[0];
    let distance = Infinity;

    for (const p of targets) {
      const d = Math.hypot(p.x - bot.x, p.z - bot.z);
      if (d < distance) {
        distance = d;
        target = p;
      }
    }

    const dx = target.x - bot.x;
    const dz = target.z - bot.z;
    const angle = Math.atan2(dz, dx);

    bot.botStrafeTimer = (bot.botStrafeTimer || 0) - dt;

    if (bot.botStrafeTimer <= 0) {
      bot.botStrafeDir = Math.random() < 0.5 ? -1 : 1;
      bot.botStrafeTimer = 0.7 + Math.random() * 1.1;
    }

    // Move closer at long range, keep distance at close range.
    let forward = distance > 10 ? 1 : distance < 5 ? -0.65 : 0.15;
    let strafe = bot.botStrafeDir || 1;

    // Combine chasing and strafing.
    let mx = Math.cos(angle) * forward +
      Math.cos(angle + Math.PI / 2) * strafe * 0.75;

    let mz = Math.sin(angle) * forward +
      Math.sin(angle + Math.PI / 2) * strafe * 0.75;

    const length = Math.hypot(mx, mz) || 1;
    mx /= length;
    mz /= length;

    const speed = 4.2;
    const nx = bot.x + mx * speed * dt;
    const nz = bot.z + mz * speed * dt;
    const limit = map.halfSize - 2;

    // Avoid arena boundaries and solid obstacles.
    const blocked = map.boxes.some(b =>
      nx + 0.8 > b.x - b.sx / 2 &&
      nx - 0.8 < b.x + b.sx / 2 &&
      nz + 0.8 > b.z - b.sz / 2 &&
      nz - 0.8 < b.z + b.sz / 2
    );

    if (
      Math.abs(nx) < limit &&
      Math.abs(nz) < limit &&
      !blocked
    ) {
      bot.x = nx;
      bot.z = nz;
    } else {
      bot.botStrafeDir *= -1;
    }

    // Face the target.
    bot.yaw = Math.atan2(-dx, -dz);

    // Shoot at the target.
    botTryShoot(room, bot);
  }
}

broadcastRoom(room);

server.listen(PORT, "0.0.0.0", () => {
  console.log(`RIVALS ARENA V2 server running on http://localhost:${PORT}`);
});
