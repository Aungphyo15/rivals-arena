(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.GAME_DATA = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  const WEAPON_ORDER = [
    "pulse",
    "burst",
    "shotgun",
    "sniper",
    "pistol",
    "revolver",
    "smg",
    "rocket"
  ];

  const WEAPONS = {
    pulse: {
      id: "pulse",
      name: "Pulse Rifle",
      shortName: "PULSE",
      slot: 1,
      damage: 24,
      headshotMult: 1.5,
      fireRate: 135,
      magSize: 30,
      reserveMax: 120,
      reloadTime: 1650,
      spread: 0.014,
      recoil: 0.016,
      pellets: 1,
      range: 120,
      auto: true,
      color: 0x38bdf8,
      muzzleColor: 0x7dd3fc,
      speed: 0
    },
    burst: {
      id: "burst",
      name: "Burst Rifle",
      shortName: "BURST",
      slot: 2,
      damage: 20,
      headshotMult: 1.6,
      fireRate: 480,
      burstCount: 3,
      burstDelay: 75,
      magSize: 27,
      reserveMax: 108,
      reloadTime: 1750,
      spread: 0.01,
      recoil: 0.02,
      pellets: 1,
      range: 125,
      auto: false,
      color: 0x6366f1,
      muzzleColor: 0xa5b4fc,
      speed: 0
    },
    shotgun: {
      id: "shotgun",
      name: "Shotgun",
      shortName: "SHOTGUN",
      slot: 3,
      damage: 14,
      headshotMult: 1.35,
      fireRate: 760,
      magSize: 8,
      reserveMax: 40,
      reloadTime: 1950,
      spread: 0.085,
      recoil: 0.055,
      pellets: 7,
      range: 36,
      auto: false,
      color: 0xf59e0b,
      muzzleColor: 0xfde68a,
      speed: 0
    },
    sniper: {
      id: "sniper",
      name: "Sniper Rifle",
      shortName: "SNIPER",
      slot: 4,
      damage: 85,
      headshotMult: 2.0,
      fireRate: 1150,
      magSize: 5,
      reserveMax: 25,
      reloadTime: 2200,
      spread: 0.002,
      recoil: 0.068,
      pellets: 1,
      range: 200,
      auto: false,
      color: 0x10b981,
      muzzleColor: 0x6ee7b7,
      speed: 0
    },
    pistol: {
      id: "pistol",
      name: "Pistol",
      shortName: "PISTOL",
      slot: 5,
      damage: 19,
      headshotMult: 1.5,
      fireRate: 210,
      magSize: 15,
      reserveMax: 75,
      reloadTime: 1150,
      spread: 0.018,
      recoil: 0.018,
      pellets: 1,
      range: 90,
      auto: false,
      color: 0x94a3b8,
      muzzleColor: 0xe2e8f0,
      speed: 0
    },
    revolver: {
      id: "revolver",
      name: "Revolver",
      shortName: "REVOLVER",
      slot: 6,
      damage: 52,
      headshotMult: 1.85,
      fireRate: 540,
      magSize: 6,
      reserveMax: 36,
      reloadTime: 1850,
      spread: 0.008,
      recoil: 0.052,
      pellets: 1,
      range: 110,
      auto: false,
      color: 0xec4899,
      muzzleColor: 0xf9a8d4,
      speed: 0
    },
    smg: {
      id: "smg",
      name: "SMG",
      shortName: "SMG",
      slot: 7,
      damage: 14,
      headshotMult: 1.4,
      fireRate: 85,
      magSize: 36,
      reserveMax: 144,
      reloadTime: 1450,
      spread: 0.036,
      recoil: 0.012,
      pellets: 1,
      range: 65,
      auto: true,
      color: 0x06b6d4,
      muzzleColor: 0x67e8f9,
      speed: 0
    },
    rocket: {
      id: "rocket",
      name: "Rocket Launcher",
      shortName: "ROCKET",
      slot: 8,
      damage: 95,
      headshotMult: 1.0,
      fireRate: 1350,
      magSize: 1,
      reserveMax: 8,
      reloadTime: 2300,
      spread: 0.006,
      recoil: 0.08,
      pellets: 1,
      range: 150,
      auto: false,
      color: 0xef4444,
      muzzleColor: 0xfca5a5,
      splashRadius: 6.2,
      speed: 46
    }
  };

  const MODES = {
    ffa: {
      id: "ffa",
      name: "Free For All",
      maxPlayers: 12,
      teamMode: false,
      scoreLimit: 15,
      durationSec: 300
    },
    duel: {
      id: "duel",
      name: "1v1 Duel",
      maxPlayers: 2,
      teamMode: true,
      scoreLimit: 7,
      durationSec: 180
    },
    duos: {
      id: "duos",
      name: "2v2 Duos",
      maxPlayers: 4,
      teamMode: true,
      scoreLimit: 12,
      durationSec: 240
    },
    tdm: {
      id: "tdm",
      name: "Team Deathmatch",
      maxPlayers: 12,
      teamMode: true,
      scoreLimit: 25,
      durationSec: 360
    },
    practice: {
      id: "practice",
      name: "Practice Mode",
      maxPlayers: 4,
      teamMode: false,
      scoreLimit: 99,
      durationSec: 600
    }
  };

  const MAPS = {
    industrial: {
      id: "industrial",
      name: "Industrial Yard",
      skyTop: 0x3b82f6,
      skyBottom: 0xcbd5e1,
      fogColor: 0x9fb8cf,
      fogNear: 38,
      fogFar: 115,
      groundColor: 0x475569,
      gridColor: 0x64748b,
      halfSize: 28,
      ambientIntensity: 0.85,
      sunColor: 0xfff3d6,
      sunIntensity: 2.1,
      sunPos: [-22, 38, 18],
      boxes: [
        // Perimeter walls
        { x: -28.5, y: 3.5, z: 0, sx: 1, sy: 7, sz: 58, color: 0x1e293b, kind: "wall" },
        { x: 28.5, y: 3.5, z: 0, sx: 1, sy: 7, sz: 58, color: 0x1e293b, kind: "wall" },
        { x: 0, y: 3.5, z: -28.5, sx: 58, sy: 7, sz: 1, color: 0x1e293b, kind: "wall" },
        { x: 0, y: 3.5, z: 28.5, sx: 58, sy: 7, sz: 1, color: 0x1e293b, kind: "wall" },
        // Shipping containers
        { x: -15, y: 1.75, z: -13, sx: 8, sy: 3.5, sz: 3.6, color: 0xd97706, kind: "container" },
        { x: 15, y: 1.75, z: 13, sx: 8, sy: 3.5, sz: 3.6, color: 0x0284c7, kind: "container" },
        { x: -15, y: 1.75, z: 13, sx: 3.6, sy: 3.5, sz: 8, color: 0x0f766e, kind: "container" },
        { x: 15, y: 1.75, z: -13, sx: 3.6, sy: 3.5, sz: 8, color: 0xb91c1c, kind: "container" },
        // Central elevated platform
        { x: 0, y: 1.2, z: 0, sx: 10, sy: 2.4, sz: 10, color: 0x334155, kind: "platform" },
        // Steps/stairs up to center platform (west & east)
        { x: -6.2, y: 0.4, z: 0, sx: 2.4, sy: 0.8, sz: 4.5, color: 0x64748b, kind: "step" },
        { x: -5.4, y: 0.8, z: 0, sx: 1.6, sy: 1.6, sz: 4.5, color: 0x64748b, kind: "step" },
        { x: 6.2, y: 0.4, z: 0, sx: 2.4, sy: 0.8, sz: 4.5, color: 0x64748b, kind: "step" },
        { x: 5.4, y: 0.8, z: 0, sx: 1.6, sy: 1.6, sz: 4.5, color: 0x64748b, kind: "step" },
        // Center cover blocks
        { x: 0, y: 3.1, z: 0, sx: 3.2, sy: 1.4, sz: 3.2, color: 0x475569, kind: "cover" },
        // Side buildings / cover walls
        { x: 0, y: 2.0, z: -16, sx: 12, sy: 4, sz: 1.8, color: 0x334155, kind: "wall" },
        { x: 0, y: 2.0, z: 16, sx: 12, sy: 4, sz: 1.8, color: 0x334155, kind: "wall" },
        // Low tactical barriers
        { x: -10, y: 0.85, z: -5, sx: 3.5, sy: 1.7, sz: 1.2, color: 0x94a3b8, kind: "cover" },
        { x: 10, y: 0.85, z: 5, sx: 3.5, sy: 1.7, sz: 1.2, color: 0x94a3b8, kind: "cover" },
        { x: 10, y: 0.85, z: -5, sx: 1.2, sy: 1.7, sz: 3.5, color: 0x94a3b8, kind: "cover" },
        { x: -10, y: 0.85, z: 5, sx: 1.2, sy: 1.7, sz: 3.5, color: 0x94a3b8, kind: "cover" },
        // Corner sniper towers
        { x: -22, y: 1.5, z: -22, sx: 6, sy: 3, sz: 6, color: 0x475569, kind: "platform" },
        { x: 22, y: 1.5, z: 22, sx: 6, sy: 3, sz: 6, color: 0x475569, kind: "platform" }
      ],
      doors: [
        { id: "door_north", x: 0, y: 1.8, z: -10, sx: 4.4, sy: 3.6, sz: 0.6, color: 0xf59e0b },
        { id: "door_south", x: 0, y: 1.8, z: 10, sx: 4.4, sy: 3.6, sz: 0.6, color: 0x38bdf8 }
      ],
      spawns: [
        { x: -22, y: 0, z: 0, team: 0 },
        { x: -21, y: 0, z: -7, team: 0 },
        { x: -21, y: 0, z: 7, team: 0 },
        { x: -10, y: 0, z: -22, team: 0 },
        { x: -10, y: 0, z: 22, team: 0 },
        { x: 22, y: 0, z: 0, team: 1 },
        { x: 21, y: 0, z: -7, team: 1 },
        { x: 21, y: 0, z: 7, team: 1 },
        { x: 10, y: 0, z: -22, team: 1 },
        { x: 10, y: 0, z: 22, team: 1 },
        { x: 0, y: 0, z: -23, team: 0 },
        { x: 0, y: 0, z: 23, team: 1 }
      ]
    },
    skybridge: {
      id: "skybridge",
      name: "Skybridge Lab",
      skyTop: 0x0f172a,
      skyBottom: 0x334155,
      fogColor: 0x1e293b,
      fogNear: 35,
      fogFar: 110,
      groundColor: 0x1f2937,
      gridColor: 0x38bdf8,
      halfSize: 28,
      ambientIntensity: 0.75,
      sunColor: 0xe0f2fe,
      sunIntensity: 1.9,
      sunPos: [20, 42, -16],
      boxes: [
        { x: -28.5, y: 3.5, z: 0, sx: 1, sy: 7, sz: 58, color: 0x0f172a, kind: "wall" },
        { x: 28.5, y: 3.5, z: 0, sx: 1, sy: 7, sz: 58, color: 0x0f172a, kind: "wall" },
        { x: 0, y: 3.5, z: -28.5, sx: 58, sy: 7, sz: 1, color: 0x0f172a, kind: "wall" },
        { x: 0, y: 3.5, z: 28.5, sx: 58, sy: 7, sz: 1, color: 0x0f172a, kind: "wall" },
        // Elevated bridge lanes
        { x: 0, y: 1.4, z: 0, sx: 26, sy: 2.8, sz: 5.5, color: 0x334155, kind: "platform" },
        { x: -14.2, y: 0.45, z: 0, sx: 2.4, sy: 0.9, sz: 5.5, color: 0x0284c7, kind: "step" },
        { x: -13.2, y: 0.9, z: 0, sx: 1.8, sy: 1.8, sz: 5.5, color: 0x0284c7, kind: "step" },
        { x: 14.2, y: 0.45, z: 0, sx: 2.4, sy: 0.9, sz: 5.5, color: 0x0284c7, kind: "step" },
        { x: 13.2, y: 0.9, z: 0, sx: 1.8, sy: 1.8, sz: 5.5, color: 0x0284c7, kind: "step" },
        // Lab pillars
        { x: -12, y: 2.5, z: -12, sx: 3, sy: 5, sz: 3, color: 0x475569, kind: "wall" },
        { x: 12, y: 2.5, z: -12, sx: 3, sy: 5, sz: 3, color: 0x475569, kind: "wall" },
        { x: -12, y: 2.5, z: 12, sx: 3, sy: 5, sz: 3, color: 0x475569, kind: "wall" },
        { x: 12, y: 2.5, z: 12, sx: 3, sy: 5, sz: 3, color: 0x475569, kind: "wall" },
        // Side shield walls
        { x: -19, y: 1.2, z: -14, sx: 1.5, sy: 2.4, sz: 7, color: 0x0ea5e9, kind: "cover" },
        { x: 19, y: 1.2, z: 14, sx: 1.5, sy: 2.4, sz: 7, color: 0x0ea5e9, kind: "cover" },
        { x: 19, y: 1.2, z: -14, sx: 1.5, sy: 2.4, sz: 7, color: 0x0ea5e9, kind: "cover" },
        { x: -19, y: 1.2, z: 14, sx: 1.5, sy: 2.4, sz: 7, color: 0x0ea5e9, kind: "cover" }
      ],
      doors: [
        { id: "lab_gate_1", x: 0, y: 1.8, z: -15, sx: 5.0, sy: 3.6, sz: 0.6, color: 0x38bdf8 },
        { id: "lab_gate_2", x: 0, y: 1.8, z: 15, sx: 5.0, sy: 3.6, sz: 0.6, color: 0x38bdf8 }
      ],
      spawns: [
        { x: -23, y: 0, z: -4, team: 0 },
        { x: -23, y: 0, z: 4, team: 0 },
        { x: -18, y: 0, z: -21, team: 0 },
        { x: -18, y: 0, z: 21, team: 0 },
        { x: 23, y: 0, z: -4, team: 1 },
        { x: 23, y: 0, z: 4, team: 1 },
        { x: 18, y: 0, z: -21, team: 1 },
        { x: 18, y: 0, z: 21, team: 1 },
        { x: 0, y: 0, z: -22, team: 0 },
        { x: 0, y: 0, z: 22, team: 1 }
      ]
    },
    citadel: {
      id: "citadel",
      name: "Neon Citadel",
      skyTop: 0x1e1b4b,
      skyBottom: 0x581c87,
      fogColor: 0x2e1065,
      fogNear: 34,
      fogFar: 108,
      groundColor: 0x1e1b2e,
      gridColor: 0xa855f7,
      halfSize: 28,
      ambientIntensity: 0.85,
      sunColor: 0xf5d0fe,
      sunIntensity: 1.8,
      sunPos: [-16, 40, -18],
      boxes: [
        { x: -28.5, y: 3.5, z: 0, sx: 1, sy: 7, sz: 58, color: 0x0f0c20, kind: "wall" },
        { x: 28.5, y: 3.5, z: 0, sx: 1, sy: 7, sz: 58, color: 0x0f0c20, kind: "wall" },
        { x: 0, y: 3.5, z: -28.5, sx: 58, sy: 7, sz: 1, color: 0x0f0c20, kind: "wall" },
        { x: 0, y: 3.5, z: 28.5, sx: 58, sy: 7, sz: 1, color: 0x0f0c20, kind: "wall" },
        // Symmetrical citadel towers
        { x: -12, y: 2.2, z: 0, sx: 5, sy: 4.4, sz: 12, color: 0x3b0764, kind: "wall" },
        { x: 12, y: 2.2, z: 0, sx: 5, sy: 4.4, sz: 12, color: 0x3b0764, kind: "wall" },
        { x: 0, y: 1.0, z: -12, sx: 10, sy: 2.0, sz: 3, color: 0x6b21a8, kind: "cover" },
        { x: 0, y: 1.0, z: 12, sx: 10, sy: 2.0, sz: 3, color: 0x6b21a8, kind: "cover" },
        // Center monolith platform
        { x: 0, y: 0.6, z: 0, sx: 8, sy: 1.2, sz: 8, color: 0x4c1d95, kind: "platform" },
        { x: 0, y: 2.2, z: 0, sx: 2.4, sy: 2.2, sz: 2.4, color: 0xc026d3, kind: "cover" },
        // Outer flank bunkers
        { x: -20, y: 1.5, z: -16, sx: 5, sy: 3, sz: 5, color: 0x312e81, kind: "container" },
        { x: 20, y: 1.5, z: 16, sx: 5, sy: 3, sz: 5, color: 0x312e81, kind: "container" },
        { x: 20, y: 1.5, z: -16, sx: 5, sy: 3, sz: 5, color: 0x312e81, kind: "container" },
        { x: -20, y: 1.5, z: 16, sx: 5, sy: 3, sz: 5, color: 0x312e81, kind: "container" }
      ],
      doors: [
        { id: "citadel_mid_w", x: -6, y: 1.8, z: 0, sx: 0.6, sy: 3.6, sz: 4.4, color: 0xe879f9 },
        { id: "citadel_mid_e", x: 6, y: 1.8, z: 0, sx: 0.6, sy: 3.6, sz: 4.4, color: 0xe879f9 }
      ],
      spawns: [
        { x: -23, y: 0, z: 0, team: 0 },
        { x: -23, y: 0, z: -8, team: 0 },
        { x: -23, y: 0, z: 8, team: 0 },
        { x: -8, y: 0, z: -22, team: 0 },
        { x: 8, y: 0, z: -22, team: 0 },
        { x: 23, y: 0, z: 0, team: 1 },
        { x: 23, y: 0, z: -8, team: 1 },
        { x: 23, y: 0, z: 8, team: 1 },
        { x: -8, y: 0, z: 22, team: 1 },
        { x: 8, y: 0, z: 22, team: 1 }
      ]
    }
  };

  return {
    WEAPON_ORDER,
    WEAPONS,
    MODES,
    MAPS,
    PLAYER_RADIUS: 0.45,
    PLAYER_HEIGHT: 1.75,
    CROUCH_HEIGHT: 1.15
  };
});
