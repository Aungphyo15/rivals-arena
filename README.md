# RIVALS ARENA V2 — Full Multiplayer 3D FPS

Upgraded 3D multiplayer FPS built with **Three.js**, **Node.js**, **Express**, and **Socket.IO**.

## Features Included
- **3 Detailed Arena Maps**: Industrial Yard, Skybridge Lab, and Neon Citadel (with procedural textures, skybox gradient dome, shadows, lighting, elevated platforms, steps, and interactive sliding doors).
- **8 Unique Weapons**: Pulse Rifle, Burst Rifle, Shotgun, Sniper Rifle, Pistol, Revolver, SMG, and Rocket Launcher (with splash damage & explosion VFX).
- **5 Game Modes**: Free For All, 1v1 Duel, 2v2 Duos, Team Deathmatch, and Practice Mode (with moving bots).
- **Server-Authoritative Multiplayer**: Create/Join rooms by code (up to 12 players), real-time movement & interpolation, team balancing, kill feed, scoreboard, match countdown, timer, score limits, and auto round restart.
- **Desktop + Mobile Controls**: Full WASD + Mouse pointer lock, Sprint (Shift), Jump (Space), Crouch (Ctrl/C), Reload (R), Weapons (1–8), Toggle Door (E), Scoreboard (Tab), Pause (Esc), plus mobile joystick & action buttons.
- **Procedural Web Audio Engine**: Shooting sounds for all 8 weapons, reload, footsteps, jump, hitmarker, elimination, rocket explosion, door slide, match start/end, and optional menu music.

## Quick Start (Local)
```bash
npm install
npm start
```
Then open `http://localhost:3000` in your browser.

## Playing With Friends (Internet Deployment)
Deploy this folder to **Render**, **Railway**, or **Glitch**:
- Build command: `npm install`
- Start command: `npm start`
- The server automatically binds to `0.0.0.0` and uses `process.env.PORT || 3000`.
Share the deployed URL with Aron and Mikel, create a room, and send them the 6-character room code!
