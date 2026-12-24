// Practice bot movement and shooting AI
if (room.mode === "practice") {
  const map = MAPS[room.mapId] || MAPS.industrial;

  for (const p of room.players.values()) {
    if (!p.isBot || !p.alive) continue;

    // Initialize AI variables if missing
    if (!Number.isFinite(p.botTimer)) {
      p.botTimer = Math.random() * 2;
    }

    if (!Number.isFinite(p.botDir)) {
      p.botDir = Math.random() * Math.PI * 2;
    }

    // Random movement
    p.botTimer -= dt;

    if (p.botTimer <= 0) {
      p.botDir = Math.random() * Math.PI * 2;
      p.botTimer = 1.5 + Math.random() * 2.5;
    }

    const speed = 2.8;
    const nx = p.x + Math.cos(p.botDir) * speed * dt;
    const nz = p.z + Math.sin(p.botDir) * speed * dt;

    const limit = map.halfSize - 5;

    if (Math.abs(nx) < limit && Math.abs(nz) < limit) {
      p.x = nx;
      p.z = nz;
    } else {
      p.botDir += Math.PI;
    }

    botTryShoot(room, p);
  }
}

broadcastRoom(room);
