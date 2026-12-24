
(function (root, factory) {
  const data = factory();

  if (typeof module !== "undefined" && module.exports) {
    module.exports = data;
  }

  if (root) {
    root.GAME_DATA = data;
  }
})(typeof window !== "undefined" ? window : globalThis, function () {
  const PLAYER_RADIUS = 0.38;
  const PLAYER_HEIGHT = 1.8;
  const CROUCH_HEIGHT = 1.15;

  const WEAPON_ORDER = [
    "pulse", "burst", "shotgun", "sniper",
    "pistol", "revolver", "smg", "rocket"
  ];

  const WEAPONS = {
    pulse: {
      name: "Pulse Rifle", shortName: "PULSE", slot: 1,
      color: "#42d9ff", muzzleColor: "#42d9ff",
      damage: 22, headshotMult: 1.5, fireRate: 0.11,
      magSize: 30, reserveMax: 120, reloadTime: 1.8,
      range: 100, recoil: 0.018, auto: true
    },
    burst: {
      name: "Burst Rifle", shortName: "BURST", slot: 2,
      color: "#8cff70", muzzleColor: "#8cff70",
      damage: 18, headshotMult: 1.5, fireRate: 0.22,
      magSize: 24, reserveMax: 120, reloadTime: 1.9,
      range: 100, recoil: 0.025, auto: false
    },
    shotgun: {
      name: "Shotgun", shortName: "SHOTGUN", slot: 3,
      color: "#ffb45c", muzzleColor: "#ffb45c",
      damage: 12, headshotMult: 1.25, pellets: 8,
      spread: 0.12, fireRate: 0.8, magSize: 8,
      reserveMax: 48, reloadTime: 2.2,
      range: 35, recoil: 0.09, auto: false
    },
    sniper: {
      name: "Sniper Rifle", shortName: "SNIPER", slot: 4,
      color: "#d49aff", muzzleColor: "#d49aff",
      damage: 85, headshotMult: 2, fireRate: 1.1,
      magSize: 5, reserveMax: 30, reloadTime: 2.5,
      range: 180, recoil: 0.12, auto: false
    },
    pistol: {
      name: "Pistol", shortName: "PISTOL", slot: 5,
      color: "#ffffff", muzzleColor: "#ffffff",
      damage: 24, headshotMult: 1.6, fireRate: 0.25,
      magSize: 15, reserveMax: 90, reloadTime: 1.3,
      range: 70, recoil: 0.025, auto: false
    },
    revolver: {
      name: "Revolver", shortName: "REVOLVER", slot: 6,
      color: "#ffc36e", muzzleColor: "#ffc36e",
      damage: 48, headshotMult: 1.8, fireRate: 0.55,
      magSize: 6, reserveMax: 36, reloadTime: 1.8,
      range: 90, recoil: 0.06, auto: false
    },
    smg: {
      name: "SMG", shortName: "SMG", slot: 7,
      color: "#ff6f91", muzzleColor: "#ff6f91",
      damage: 15, headshotMult: 1.4, fireRate: 0.075,
      magSize: 35, reserveMax: 140, reloadTime: 1.7,
      range: 65, recoil: 0.035, auto: true
    },
    rocket: {
      name: "Rocket Launcher", shortName: "ROCKET", slot: 8,
      color: "#ff7043", muzzleColor: "#ff7043",
      damage: 90, headshotMult: 1, fireRate: 1.2,
      magSize: 4, reserveMax: 20, reloadTime: 2.8,
      range: 100, recoil: 0.14, auto: false,
      splashRadius: 5
    }
  };

  const MODES = {
    ffa: {
      name: "FREE FOR ALL",
      teamMode: false,
      scoreLimit: 30,
      durationSec: 300,
      maxPlayers: 12
    },
    duel: {
      name: "1V1 DUEL",
      teamMode: true,
      scoreLimit: 15,
      durationSec: 300,
      maxPlayers: 2
    },
    duos: {
      name: "2V2 DUOS",
      teamMode: true,
      scoreLimit: 25,
      durationSec: 360,
      maxPlayers: 4
    },
    tdm: {
      name: "TEAM DEATHMATCH",
      teamMode: true,
      scoreLimit: 50,
      durationSec: 600,
      maxPlayers: 12
    },
    practice: {
      name: "PRACTICE",
      teamMode: false,
      scoreLimit: 999,
      durationSec: 9999,
      maxPlayers: 1
    }
  };

  const makeMap = (settings) => ({
    ...settings,
    boxes: settings.boxes || [],
    doors: settings.doors || [],
    spawns: settings.spawns || []
  });

  const MAPS = {
    industrial: makeMap({
      name: "INDUSTRIAL YARD",
      halfSize: 35,
      fogColor: 0x647586,
      fogNear: 35,
      fogFar: 100,
      skyTop: 0x507a9d,
      skyBottom: 0xc1d0d7,
      ambientIntensity: 1.0,
      sunColor: 0xffe4bd,
      sunIntensity: 1.8,
      sunPos: [30, 50, 25],
      groundColor: 0x343c45,
      gridColor: 0x66717b,
      boxes: [
        { x: -12, y: 2, z: -8, sx: 8, sy: 4, sz: 8, color: 0x687783, kind: "container" },
        { x: 12, y: 2, z: 8, sx: 8, sy: 4, sz: 8, color: 0x687783, kind: "container" },
        { x: 0, y: 1.5, z: -16, sx: 12, sy: 3, sz: 3, color: 0x59636d, kind: "wall" },
        { x: 0, y: 1.5, z: 16, sx: 12, sy: 3, sz: 3, color: 0x59636d, kind: "wall" },
        { x: -22, y: 1.5, z: 0, sx: 3, sy: 3, sz: 12, color: 0x59636d, kind: "wall" },
        { x: 22, y: 1.5, z: 0, sx: 3, sy: 3, sz: 12, color: 0x59636d, kind: "wall" },
        { x: -8, y: 1, z: 8, sx: 5, sy: 2, sz: 3, color: 0x9a7048, kind: "crate" },
        { x: 8, y: 1, z: -8, sx: 5, sy: 2, sz: 3, color: 0x9a7048, kind: "crate" },
        { x: 0, y: 1, z: 0, sx: 4, sy: 2, sz: 4, color: 0x78838c, kind: "cover" }
      ],
      doors: [
        { id: "factory-door", x: 0, y: 1.5, z: -16, sx: 3, sy: 3, sz: 0.3, color: 0x9b7049 }
      ],
      spawns: [
        { team: "blue", x: -25, y: 1, z: -25 },
        { team: "blue", x: -25, y: 1, z: 25 },
        { team: "red", x: 25, y: 1, z: -25 },
        { team: "red", x: 25, y: 1, z: 25 }
      ]
    }),

    skybridge: makeMap({
      name: "SKYBRIDGE LAB",
      halfSize: 35,
      fogColor: 0x8ba9c5,
      fogNear: 45,
      fogFar: 120,
      skyTop: 0x347bb7,
      skyBottom: 0xd6e9f5,
      ambientIntensity: 1.2,
      sunColor: 0xffffff,
      sunIntensity: 2,
      sunPos: [20, 60, 10],
      groundColor: 0x4b596b,
      gridColor: 0x8295a8,
      boxes: [
        { x: -15, y: 2, z: 0, sx: 8, sy: 4, sz: 8, color: 0x536f8a, kind: "platform" },
        { x: 15, y: 2, z: 0, sx: 8, sy: 4, sz: 8, color: 0x536f8a, kind: "platform" },
        { x: 0, y: 1, z: -12, sx: 10, sy: 2, sz: 4, color: 0x6a8ca8, kind: "bridge" },
        { x: 0, y: 1, z: 12, sx: 10, sy: 2, sz: 4, color: 0x6a8ca8, kind: "bridge" },
        { x: -5, y: 1.5, z: 0, sx: 3, sy: 3, sz: 7, color: 0x728da5, kind: "cover" },
        { x: 5, y: 1.5, z: 0, sx: 3, sy: 3, sz: 7, color: 0x728da5, kind: "cover" },
        { x: 0, y: 3, z: 0, sx: 5, sy: 1, sz: 5, color: 0x9bb7cb, kind: "platform" }
      ],
      doors: [],
      spawns: [
        { team: "blue", x: -25, y: 1, z: 0 },
        { team: "blue", x: -25, y: 1, z: 10 },
        { team: "red", x: 25, y: 1, z: 0 },
        { team: "red", x: 25, y: 1, z: -10 }
      ]
    }),

    citadel: makeMap({
      name: "NEON CITADEL",
      halfSize: 35,
      fogColor: 0x241d42,
      fogNear: 30,
      fogFar: 95,
      skyTop: 0x100d2d,
      skyBottom: 0x49376b,
      ambientIntensity: 0.8,
      sunColor: 0xb7a4ff,
      sunIntensity: 1.5,
      sunPos: [-20, 45, 25],
      groundColor: 0x25233b,
      gridColor: 0x65558d,
      boxes: [
        { x: -14, y: 2, z: -14, sx: 8, sy: 4, sz: 8, color: 0x55447c, kind: "building" },
        { x: 14, y: 2, z: 14, sx: 8, sy: 4, sz: 8, color: 0x55447c, kind: "building" },
        { x: 14, y: 2, z: -14, sx: 8, sy: 4, sz: 8, color: 0x403b65, kind: "building" },
        { x: -14, y: 2, z: 14, sx: 8, sy: 4, sz: 8, color: 0x403b65, kind: "building" },
        { x: 0, y: 1, z: 0, sx: 8, sy: 2, sz: 8, color: 0x7656a8, kind: "cover" },
        { x: 0, y: 1.5, z: -23, sx: 16, sy: 3, sz: 3, color: 0x4d4772, kind: "wall" },
        { x: 0, y: 1.5, z: 23, sx: 16, sy: 3, sz: 3, color: 0x4d4772, kind: "wall" }
      ],
      doors: [],
      spawns: [
        { team: "blue", x: -25, y: 1, z: -25 },
        { team: "blue", x: -25, y: 1, z: 25 },
        { team: "red", x: 25, y: 1, z: -25 },
        { team: "red", x: 25, y: 1, z: 25 }
      ]
    })
  };

  return {
    WEAPON_ORDER,
    WEAPONS,
    MODES,
    MAPS,
    PLAYER_RADIUS,
    PLAYER_HEIGHT,
    CROUCH_HEIGHT
  };
});
